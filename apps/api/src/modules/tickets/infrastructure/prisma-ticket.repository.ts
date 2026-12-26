import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { ConversationClosedError, ConversationEscalatedError } from "../../conversations/domain/conversation-errors";
import { MessageRole, StoredMessage } from "../../conversations/domain/conversation-repository.port";
import {
  appendMessage,
  lockConversation,
  readLatestMessages,
  syncConversationStatus
} from "../../conversations/infrastructure/conversation-transaction";
import { IdempotencyKeyReusedError } from "../domain/ticket-errors";
import { TicketOverview, TicketRecord, TicketRepositoryPort } from "../domain/ticket-repository.port";
import { isActiveTicket, isAwaitingReply, ticketStatusAfterReply } from "../domain/ticket-status";

// Leaves out idempotencyKey, which never goes back to clients.
const select = {
  id: true,
  organizationId: true,
  conversationId: true,
  number: true,
  summary: true,
  description: true,
  contactEmail: true,
  contactPhone: true,
  category: true,
  priority: true,
  status: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.TicketSelect;

/** Adds `awaitingReply`. Reads one row per conversation: a nested `take: 1` would load every message in memory. */
async function toOverviews(client: Prisma.TransactionClient, tickets: TicketRecord[]): Promise<TicketOverview[]> {
  const conversationIds = tickets.filter(({ status }) => isActiveTicket(status)).map(({ conversationId }) => conversationId);
  // Only people count: a new ticket waits for a person even though the AI spoke last.
  const rows = conversationIds.length === 0 ? [] : await client.$queryRaw<{ conversationId: string; role: MessageRole }[]>`
    SELECT DISTINCT ON ("conversationId") "conversationId", "role"::text AS "role"
    FROM "Message"
    WHERE "conversationId" = ANY(${conversationIds}::uuid[]) AND "role" IN ('USER', 'ATTENDANT')
    ORDER BY "conversationId", "createdAt" DESC, "id" DESC`;
  const lastRole = new Map(rows.map(({ conversationId, role }) => [conversationId, role]));
  return tickets.map((ticket) => ({ ...ticket, awaitingReply: isAwaitingReply(ticket.status, lastRole.get(ticket.conversationId)) }));
}

@Injectable()
export class PrismaTicketRepository implements TicketRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async createConfirmed(input: Omit<TicketRecord, "id" | "createdAt" | "updatedAt"> & { idempotencyKey: string }): Promise<TicketRecord> {
    const { organizationId, conversationId, idempotencyKey } = input;
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const current = await lockConversation(transaction, organizationId, conversationId);
        // Before the status checks: the retry of a successful creation finds the conversation already escalated.
        const existing = await this.findByKey(transaction, organizationId, conversationId, idempotencyKey);
        if (existing) return existing;
        if (current === "CLOSED") throw new ConversationClosedError();
        if (current === "ESCALATED") throw new ConversationEscalatedError();
        const ticket = await transaction.ticket.create({ data: input, select });
        await transaction.ticketAuditEvent.create({
          data: { organizationId, ticketId: ticket.id, type: "CREATED", changes: { status: ticket.status } }
        });
        await syncConversationStatus(transaction, { conversationId, current, ticketNumber: ticket.number });
        return ticket;
      });
    } catch (error) {
      // The same key raced in from another conversation, which the lock does not cover.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.findByKey(this.prisma, organizationId, conversationId, idempotencyKey);
        if (existing) return existing;
      }
      throw error;
    }
  }

  async list(organizationId: string, filters: { status?: TicketRecord["status"]; priority?: TicketRecord["priority"] }): Promise<TicketOverview[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { organizationId, ...filters },
      orderBy: { updatedAt: "desc" },
      select
    });
    return toOverviews(this.prisma, rows);
  }

  async findDetail(organizationId: string, ticketId: string): Promise<{ ticket: TicketOverview; messages: StoredMessage[]; chatAvailable: boolean } | null> {
    const row = await this.prisma.ticket.findFirst({ where: { id: ticketId, organizationId }, select });
    if (!row) return null;
    const [[ticket], messages, sessions] = await Promise.all([
      toOverviews(this.prisma, [row]),
      readLatestMessages(this.prisma, row.conversationId),
      this.prisma.anonymousSession.count({
        where: { conversationId: row.conversationId, revokedAt: null, expiresAt: { gt: new Date() } }
      })
    ]);
    return { ticket: ticket!, messages, chatAvailable: sessions > 0 };
  }

  update(input: {
    organizationId: string;
    ticketId: string;
    actorUserId: string;
    status?: TicketRecord["status"];
    priority?: TicketRecord["priority"];
    category?: string | null;
  }): Promise<TicketOverview | null> {
    const { organizationId, ticketId, actorUserId, ...data } = input;
    return this.withLockedTicket(organizationId, ticketId, async (transaction, ticket, current) => {
      if (Object.values(data).some((value) => value !== undefined)) {
        await transaction.ticket.update({ where: { id: ticketId }, data });
        await transaction.ticketAuditEvent.create({
          data: { organizationId, ticketId, actorUserId, type: "UPDATED", changes: data }
        });
        await syncConversationStatus(transaction, {
          conversationId: ticket.conversationId,
          current,
          ticketNumber: ticket.number
        });
      }
      const [updated] = await toOverviews(transaction, [await transaction.ticket.findUniqueOrThrow({ where: { id: ticketId }, select })]);
      return updated!;
    });
  }

  reply(input: { organizationId: string; ticketId: string; actorUserId: string; content: string }): Promise<StoredMessage | null> {
    const { organizationId, ticketId, actorUserId, content } = input;
    return this.withLockedTicket(organizationId, ticketId, async (transaction, ticket, current) => {
      const status = ticketStatusAfterReply(ticket.status);
      if (current === "CLOSED") throw new ConversationClosedError();
      if (status !== ticket.status) {
        await transaction.ticket.update({ where: { id: ticketId }, data: { status } });
        await transaction.ticketAuditEvent.create({
          data: { organizationId, ticketId, actorUserId, type: "UPDATED", changes: { status } }
        });
      }
      return appendMessage(transaction, {
        conversationId: ticket.conversationId,
        role: "ATTENDANT",
        content,
        authorUserId: actorUserId
      });
    });
  }

  /** Runs `work` with the conversation locked and the ticket read after the lock. Null when the ticket does not exist. */
  private withLockedTicket<T>(
    organizationId: string,
    ticketId: string,
    work: (
      transaction: Prisma.TransactionClient,
      ticket: TicketRecord,
      conversationStatus: Awaited<ReturnType<typeof lockConversation>>
    ) => Promise<T>
  ): Promise<T | null> {
    return this.prisma.$transaction(async (transaction) => {
      const where = { id: ticketId, organizationId };
      // The conversation of a ticket never changes, so it is safe to read it before locking.
      const found = await transaction.ticket.findFirst({ where, select: { conversationId: true } });
      if (!found) return null;
      const current = await lockConversation(transaction, organizationId, found.conversationId);
      return work(transaction, await transaction.ticket.findFirstOrThrow({ where, select }), current);
    });
  }

  private async findByKey(
    client: Prisma.TransactionClient,
    organizationId: string,
    conversationId: string,
    idempotencyKey: string
  ): Promise<TicketRecord | null> {
    const ticket = await client.ticket.findUnique({
      where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
      select
    });
    if (ticket && ticket.conversationId !== conversationId) throw new IdempotencyKeyReusedError();
    return ticket;
  }
}
