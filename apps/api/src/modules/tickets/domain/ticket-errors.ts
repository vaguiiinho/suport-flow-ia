import { DomainError } from "../../../shared/domain/errors/domain-error";

export class TicketNotFoundError extends DomainError {
  constructor() {
    super("NOT_FOUND", "TICKET_NOT_FOUND", "Ticket not found");
  }
}

export class TicketNotActiveError extends DomainError {
  constructor() {
    super("CONFLICT", "TICKET_NOT_ACTIVE", "Reopen the ticket to reply");
  }
}

export class IdempotencyKeyReusedError extends DomainError {
  constructor() {
    super("CONFLICT", "IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was used by another conversation");
  }
}
