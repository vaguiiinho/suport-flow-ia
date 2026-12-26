import { PanelMessage, toPanelMessage } from "../../conversations/application/chat-message.output";
import { TicketNotFoundError } from "../domain/ticket-errors";
import { TicketOverview, TicketRepositoryPort } from "../domain/ticket-repository.port";

export type GetTicketDetailInput = { organizationId: string; ticketId: string };
export type GetTicketDetailOutput = TicketOverview & { chatAvailable: boolean; messages: PanelMessage[] };

export class GetTicketDetailUseCase {
  constructor(private readonly tickets: TicketRepositoryPort) {}

  async execute({ organizationId, ticketId }: GetTicketDetailInput): Promise<GetTicketDetailOutput> {
    const detail = await this.tickets.findDetail(organizationId, ticketId);
    if (!detail) throw new TicketNotFoundError();
    return { ...detail.ticket, chatAvailable: detail.chatAvailable, messages: detail.messages.map(toPanelMessage) };
  }
}
