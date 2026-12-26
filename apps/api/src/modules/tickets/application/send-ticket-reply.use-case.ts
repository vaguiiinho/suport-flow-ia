import { PanelMessage, toPanelMessage } from "../../conversations/application/chat-message.output";
import { MessageContent } from "../../conversations/domain/message-content.vo";
import { TicketNotFoundError } from "../domain/ticket-errors";
import { TicketRepositoryPort } from "../domain/ticket-repository.port";

export type SendTicketReplyInput = { organizationId: string; ticketId: string; actorUserId: string; content: string };
export type SendTicketReplyOutput = PanelMessage;

export class SendTicketReplyUseCase {
  constructor(private readonly tickets: TicketRepositoryPort) {}

  async execute(input: SendTicketReplyInput): Promise<SendTicketReplyOutput> {
    const content = MessageContent.create(input.content).value;
    const message = await this.tickets.reply({ ...input, content });
    if (!message) throw new TicketNotFoundError();
    return toPanelMessage(message);
  }
}
