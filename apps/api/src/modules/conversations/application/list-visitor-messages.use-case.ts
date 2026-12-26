import { OrganizationContext } from "../../../shared/organization/organization-context";
import { ConversationAccessDeniedError } from "../domain/conversation-errors";
import { ConversationRepositoryPort } from "../domain/conversation-repository.port";
import { ChatMessage, toChatMessage } from "./chat-message.output";

export type ListVisitorMessagesInput = { context: OrganizationContext; conversationId: string };
export type ListVisitorMessagesOutput = { mode: "AI" | "HUMAN"; ticketNumber: string | null; messages: ChatMessage[] };

export class ListVisitorMessagesUseCase {
  constructor(private readonly conversations: ConversationRepositoryPort) {}

  async execute({ context, conversationId }: ListVisitorMessagesInput): Promise<ListVisitorMessagesOutput> {
    if (context.actor.kind !== "ANONYMOUS" || context.actor.conversationId !== conversationId) {
      throw new ConversationAccessDeniedError();
    }
    const history = await this.conversations.findHistory(context.organizationId, conversationId);
    if (!history) throw new ConversationAccessDeniedError();
    return {
      mode: history.status === "ESCALATED" ? "HUMAN" : "AI",
      ticketNumber: history.activeTicketNumber,
      messages: history.messages.map(toChatMessage)
    };
  }
}
