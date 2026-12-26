import { Prisma } from "../../../generated/prisma/client";
import { ACTIVE_TICKET_STATUSES, conversationStatusFor, handoffNotice } from "../../tickets/domain/ticket-status";
import { ConversationStatus, HISTORY_LIMIT, MessageRole, StoredMessage } from "../domain/conversation-repository.port";

type Transaction = Prisma.TransactionClient;

export const messageSelect = {
  id: true,
  role: true,
  content: true,
  citations: true,
  createdAt: true,
  author: { select: { email: true } }
} satisfies Prisma.MessageSelect;

const newestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.MessageOrderByWithRelationInput[];

export function toStoredMessage({ author, ...message }: Prisma.MessageGetPayload<{ select: typeof messageSelect }>): StoredMessage {
  return { ...message, authorLogin: author?.email ?? null };
}

export async function readLatestMessages(client: Transaction, conversationId: string): Promise<StoredMessage[]> {
  const rows = await client.message.findMany({ where: { conversationId }, orderBy: newestFirst, take: HISTORY_LIMIT, select: messageSelect });
  return rows.reverse().map(toStoredMessage);
}

/**
 * Locks the conversation row until the transaction ends. Every write to a conversation, its messages or its tickets
 * takes this lock first, which serializes them and rules out deadlocks.
 */
export async function lockConversation(
  transaction: Transaction,
  organizationId: string,
  conversationId: string
): Promise<ConversationStatus> {
  const rows = await transaction.$queryRaw<{ status: ConversationStatus }[]>`
    SELECT "status"::text AS "status" FROM "Conversation"
    WHERE "id" = ${conversationId}::uuid AND "organizationId" = ${organizationId}::uuid
    FOR UPDATE`;
  if (!rows[0]) throw new Error("Conversation unavailable");
  return rows[0].status;
}

/** The conversation must be locked. */
export async function appendMessage(
  transaction: Transaction,
  input: { conversationId: string; role: MessageRole; content: string; citations?: unknown; authorUserId?: string }
): Promise<StoredMessage> {
  const last = await transaction.message.findFirst({
    where: { conversationId: input.conversationId },
    orderBy: newestFirst,
    select: { createdAt: true }
  });
  // Messages of one transaction can share a millisecond; strictly increasing times keep the history in order.
  const createdAt = new Date(Math.max(Date.now(), last ? last.createdAt.getTime() + 1 : 0));
  const row = await transaction.message.create({
    data: { ...input, citations: input.citations as Prisma.InputJsonValue | undefined, createdAt },
    select: messageSelect
  });
  return toStoredMessage(row);
}

/** Aligns the locked conversation with its tickets and records the handoff when its status really changes. */
export async function syncConversationStatus(
  transaction: Transaction,
  input: { conversationId: string; current: ConversationStatus; ticketNumber: string }
): Promise<void> {
  const active = await transaction.ticket.count({
    where: { conversationId: input.conversationId, status: { in: [...ACTIVE_TICKET_STATUSES] } }
  });
  const status = conversationStatusFor(input.current, active > 0);
  if (status === input.current) return;
  await transaction.conversation.update({ where: { id: input.conversationId }, data: { status } });
  await appendMessage(transaction, {
    conversationId: input.conversationId,
    role: "SYSTEM",
    content: handoffNotice(status, input.ticketNumber)
  });
}
