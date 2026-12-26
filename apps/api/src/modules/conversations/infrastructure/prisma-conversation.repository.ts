import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { ACTIVE_TICKET_STATUSES } from "../../tickets/domain/ticket-status";
import { ConversationClosedError } from "../domain/conversation-errors";
import { ConversationHistory, ConversationRepositoryPort, ConversationStatus, StoredMessage } from "../domain/conversation-repository.port";
import { appendMessage, lockConversation, readLatestMessages } from "./conversation-transaction";

@Injectable()
export class PrismaConversationRepository implements ConversationRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  addCustomerMessage(input: {
    organizationId: string;
    conversationId: string;
    content: string;
    since: Date;
    rateLimit: number;
  }): Promise<{ message: StoredMessage; status: ConversationStatus } | null> {
    const { organizationId, conversationId, content, since, rateLimit } = input;
    return this.prisma.$transaction(async (transaction) => {
      const status = await lockConversation(transaction, organizationId, conversationId);
      if (status === "CLOSED") throw new ConversationClosedError();
      const recent = await transaction.message.count({ where: { conversationId, role: "USER", createdAt: { gte: since } } });
      if (recent >= rateLimit) return null;
      const message = await appendMessage(transaction, { conversationId, role: "USER", content });
      return { message, status };
    });
  }

  addAssistantMessage(input: {
    organizationId: string;
    conversationId: string;
    content: string;
    citations: unknown;
  }): Promise<StoredMessage> {
    const { organizationId, conversationId, content, citations } = input;
    return this.prisma.$transaction(async (transaction) => {
      const status = await lockConversation(transaction, organizationId, conversationId);
      if (status === "CLOSED") throw new ConversationClosedError();
      return appendMessage(transaction, { conversationId, role: "ASSISTANT", content, citations });
    });
  }

  async findHistory(organizationId: string, conversationId: string): Promise<ConversationHistory | null> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, organizationId },
      select: {
        status: true,
        tickets: {
          where: { status: { in: [...ACTIVE_TICKET_STATUSES] } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { number: true }
        }
      }
    });
    if (!conversation) return null;
    return {
      status: conversation.status,
      activeTicketNumber: conversation.tickets[0]?.number ?? null,
      messages: await readLatestMessages(this.prisma, conversationId)
    };
  }
}
