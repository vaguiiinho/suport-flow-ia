import type { ConversationStatus, MessageRole } from "../../conversations/domain/conversation-repository.port";
import { TicketNotActiveError } from "./ticket-errors";
import type { TicketStatus } from "./ticket-repository.port";

export const ACTIVE_TICKET_STATUSES: readonly TicketStatus[] = ["OPEN", "IN_PROGRESS"];

export function isActiveTicket(status: TicketStatus): boolean {
  return ACTIVE_TICKET_STATUSES.includes(status);
}

/** A conversation is escalated while it has an active ticket. A closed one stays closed. */
export function conversationStatusFor(current: ConversationStatus, hasActiveTicket: boolean): ConversationStatus {
  if (current === "CLOSED") return current;
  return hasActiveTicket ? "ESCALATED" : "OPEN";
}

export function ticketStatusAfterReply(status: TicketStatus): TicketStatus {
  if (!isActiveTicket(status)) throw new TicketNotActiveError();
  return "IN_PROGRESS";
}

export function isAwaitingReply(status: TicketStatus, lastPersonRole: MessageRole | undefined): boolean {
  return isActiveTicket(status) && lastPersonRole === "USER";
}

export function handoffNotice(status: ConversationStatus, ticketNumber: string): string {
  return status === "ESCALATED"
    ? `Atendimento humano aberto. Chamado ${ticketNumber}.`
    : "Atendimento encerrado. O assistente virtual voltou a responder.";
}
