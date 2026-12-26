export const CONVERSATION_REPOSITORY = Symbol("CONVERSATION_REPOSITORY");

/** How many messages a history returns: the latest ones. */
export const HISTORY_LIMIT = 200;

export type ConversationStatus = "OPEN" | "ESCALATED" | "CLOSED";
export type MessageRole = "USER" | "ASSISTANT" | "ATTENDANT" | "SYSTEM";

export interface StoredMessage {
  id: string;
  role: MessageRole;
  content: string;
  citations: unknown;
  createdAt: Date;
  authorLogin: string | null;
}

export interface ConversationHistory {
  status: ConversationStatus;
  activeTicketNumber: string | null;
  /** Oldest first. */
  messages: StoredMessage[];
}

export interface ConversationRepositoryPort {
  /**
   * Stores a customer message and returns the conversation status at that moment, or null when the customer
   * already sent `rateLimit` messages since `since`. Throws ConversationClosedError.
   */
  addCustomerMessage(input: {
    organizationId: string;
    conversationId: string;
    content: string;
    since: Date;
    rateLimit: number;
  }): Promise<{ message: StoredMessage; status: ConversationStatus } | null>;
  /** Stored even if the conversation was escalated while the answer was being written. Throws ConversationClosedError. */
  addAssistantMessage(input: {
    organizationId: string;
    conversationId: string;
    content: string;
    citations: unknown;
  }): Promise<StoredMessage>;
  findHistory(organizationId: string, conversationId: string): Promise<ConversationHistory | null>;
}
