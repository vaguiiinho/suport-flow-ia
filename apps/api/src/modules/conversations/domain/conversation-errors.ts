import { DomainError } from "../../../shared/domain/errors/domain-error";

export class InvalidMessageContentError extends DomainError {
  constructor(maxCharacters: number) {
    super("INVALID", "INVALID_MESSAGE_CONTENT", `A message needs 1 to ${maxCharacters} characters and cannot be blank`);
  }
}

export class ConversationClosedError extends DomainError {
  constructor() {
    super("CONFLICT", "CONVERSATION_CLOSED", "This conversation is closed");
  }
}

export class ConversationEscalatedError extends DomainError {
  constructor() {
    super("CONFLICT", "CONVERSATION_ESCALATED", "This conversation already has an active ticket");
  }
}

export class ConversationAccessDeniedError extends DomainError {
  constructor() {
    super("FORBIDDEN", "CONVERSATION_ACCESS_DENIED", "Conversation does not belong to this session");
  }
}
