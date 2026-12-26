import type { StoredMessage } from "../../conversations/domain/conversation-repository.port";

export const TICKET_REPOSITORY = Symbol("TICKET_REPOSITORY");

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface TicketRecord {
  id: string;
  organizationId: string;
  conversationId: string;
  number: string;
  summary: string;
  description: string;
  contactEmail: string | null;
  contactPhone: string | null;
  category: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type TicketOverview = TicketRecord & { awaitingReply: boolean };

export interface TicketRepositoryPort {
  /**
   * Repeating an idempotency key returns the ticket it created. Throws ConversationClosedError,
   * ConversationEscalatedError or IdempotencyKeyReusedError.
   */
  createConfirmed(input: Omit<TicketRecord, "id" | "createdAt" | "updatedAt"> & { idempotencyKey: string }): Promise<TicketRecord>;
  list(organizationId: string, filters: { status?: TicketStatus; priority?: TicketPriority }): Promise<TicketOverview[]>;
  /** Messages come oldest first. `chatAvailable` tells whether the customer can still open the conversation. */
  findDetail(organizationId: string, ticketId: string): Promise<{ ticket: TicketOverview; messages: StoredMessage[]; chatAvailable: boolean } | null>;
  update(input: {
    organizationId: string;
    ticketId: string;
    actorUserId: string;
    status?: TicketStatus;
    priority?: TicketPriority;
    category?: string | null;
  }): Promise<TicketOverview | null>;
  /** Null when the ticket does not exist. Throws TicketNotActiveError or ConversationClosedError. */
  reply(input: { organizationId: string; ticketId: string; actorUserId: string; content: string }): Promise<StoredMessage | null>;
}
