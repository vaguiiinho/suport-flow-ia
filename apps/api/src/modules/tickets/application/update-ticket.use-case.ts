import { TicketNotFoundError } from "../domain/ticket-errors";
import { TicketOverview, TicketPriority, TicketRepositoryPort, TicketStatus } from "../domain/ticket-repository.port";

export type UpdateTicketInput = {
  organizationId: string;
  ticketId: string;
  actorUserId: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: string | null;
};
export type UpdateTicketOutput = TicketOverview;

export class UpdateTicketUseCase {
  constructor(private readonly tickets: TicketRepositoryPort) {}

  async execute(input: UpdateTicketInput): Promise<UpdateTicketOutput> {
    // A JSON null means "leave as it is" for the fields that cannot be empty.
    const ticket = await this.tickets.update({
      ...input,
      status: input.status ?? undefined,
      priority: input.priority ?? undefined
    });
    if (!ticket) throw new TicketNotFoundError();
    return ticket;
  }
}
