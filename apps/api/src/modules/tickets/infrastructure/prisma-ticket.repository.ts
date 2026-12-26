import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { TicketRecord, TicketRepositoryPort } from "../domain/ticket-repository.port";

@Injectable()
export class PrismaTicketRepository implements TicketRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async createConfirmed(input: Omit<TicketRecord, "id" | "createdAt" | "updatedAt"> & { idempotencyKey: string }): Promise<TicketRecord> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const existing = await transaction.ticket.findUnique({
          where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }
        });
        if (existing) return existing;
        const conversation = await transaction.conversation.findFirst({
          where: { id: input.conversationId, organizationId: input.organizationId, status: "OPEN" }, select: { id: true }
        });
        if (!conversation) throw new Error("Conversation unavailable");
        const ticket = await transaction.ticket.create({ data: input });
        await transaction.ticketAuditEvent.create({
          data: { organizationId: input.organizationId, ticketId: ticket.id, type: "CREATED", changes: { status: ticket.status } }
        });
        await transaction.conversation.update({ where: { id: conversation.id }, data: { status: "ESCALATED" } });
        return ticket;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.prisma.ticket.findUnique({
          where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  list(organizationId: string, filters: { status?: TicketRecord["status"]; priority?: TicketRecord["priority"] }): Promise<TicketRecord[]> {
    return this.prisma.ticket.findMany({ where: { organizationId, ...filters }, orderBy: { updatedAt: "desc" } });
  }

  find(organizationId: string, ticketId: string): Promise<TicketRecord | null> {
    return this.prisma.ticket.findFirst({ where: { id: ticketId, organizationId } });
  }

  async updateManual(input: {
    organizationId: string;
    ticketId: string;
    actorUserId: string;
    status?: TicketRecord["status"];
    priority?: TicketRecord["priority"];
    category?: string | null;
  }): Promise<TicketRecord | null> {
    const { organizationId, ticketId, actorUserId, ...data } = input;
    if (Object.values(data).every((value) => value === undefined)) return this.find(organizationId, ticketId);
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.ticket.updateMany({ where: { id: ticketId, organizationId }, data });
      if (updated.count === 0) return null;
      const ticket = await transaction.ticket.findFirstOrThrow({ where: { id: ticketId, organizationId } });
      await transaction.ticketAuditEvent.create({
        data: { organizationId, ticketId, actorUserId, type: "UPDATED", changes: data }
      });
      return ticket;
    });
  }
}
