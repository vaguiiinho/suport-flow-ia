import { HttpException, HttpStatus, Inject, Injectable } from "@nestjs/common";
import { AssistantService } from "../../assistant/application/assistant.service";
import { OrganizationContext } from "../../../shared/organization/organization-context";
import { CONVERSATION_CONFIG, ConversationConfig } from "./conversation-config";
import { ConversationAccessDeniedError } from "../domain/conversation-errors";
import { CONVERSATION_REPOSITORY, ConversationRepositoryPort } from "../domain/conversation-repository.port";
import { MessageContent } from "../domain/message-content.vo";

export interface TicketDraft {
  summary: string;
  category: "GENERAL";
  priority: "MEDIUM";
  requiresReview: true;
  requiresConfirmation: true;
}

@Injectable()
export class ConversationService {
  constructor(
    @Inject(CONVERSATION_REPOSITORY) private readonly repository: ConversationRepositoryPort,
    private readonly assistant: AssistantService,
    @Inject(CONVERSATION_CONFIG) private readonly config: ConversationConfig
  ) {}

  async sendMessage(context: OrganizationContext, conversationId: string, contentInput: string, requestId?: string) {
    if (context.actor.kind !== "ANONYMOUS" || context.actor.conversationId !== conversationId) {
      throw new ConversationAccessDeniedError();
    }
    const content = MessageContent.create(contentInput, this.config.messageMaxCharacters).value;
    const { organizationId } = context;
    const stored = await this.repository.addCustomerMessage({
      organizationId,
      conversationId,
      content,
      since: new Date(Date.now() - this.config.messageRateWindowSeconds * 1000),
      rateLimit: this.config.messageRateLimit
    });
    if (!stored) {
      throw new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, code: "MESSAGE_RATE_LIMITED", message: "Too many messages. Please wait before trying again." },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    const { id, role, createdAt } = stored.message;
    const message = { id, role, content, createdAt: createdAt.toISOString() };
    // A person is handling an escalated conversation, so the AI stays silent.
    if (stored.status === "ESCALATED") return { message, answer: null, ticketDraft: null };

    const assistant = await this.assistant.answer(context, content);
    const reply = await this.repository.addAssistantMessage({
      organizationId,
      conversationId,
      content: assistant.answer,
      citations: { citations: assistant.citations, execution: { requestId: requestId ?? null, ...assistant.metadata } }
    });
    return {
      message,
      answer: { ...assistant, createdAt: reply.createdAt.toISOString() },
      ticketDraft: assistant.canOpenTicket ? this.ticketDraft(content) : null
    };
  }

  private ticketDraft(content: string): TicketDraft {
    const normalized = content.replace(/\s+/g, " ").trim();
    return {
      summary: normalized.slice(0, 160),
      category: "GENERAL",
      priority: "MEDIUM",
      requiresReview: true,
      requiresConfirmation: true
    };
  }
}
