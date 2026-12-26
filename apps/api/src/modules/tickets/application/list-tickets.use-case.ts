import { TicketOverview, TicketPriority, TicketRepositoryPort, TicketStatus } from "../domain/ticket-repository.port";

export type ListTicketsInput = { organizationId: string; status?: TicketStatus; priority?: TicketPriority };
export type ListTicketsOutput = TicketOverview[];

export class ListTicketsUseCase {
  constructor(private readonly tickets: TicketRepositoryPort) {}

  execute({ organizationId, status, priority }: ListTicketsInput): Promise<ListTicketsOutput> {
    return this.tickets.list(organizationId, { status, priority });
  }
}
