import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { GetTicketDetailUseCase } from "./application/get-ticket-detail.use-case";
import { ListTicketsUseCase } from "./application/list-tickets.use-case";
import { SendTicketReplyUseCase } from "./application/send-ticket-reply.use-case";
import { TicketService } from "./application/ticket.service";
import { UpdateTicketUseCase } from "./application/update-ticket.use-case";
import { TICKET_REPOSITORY, TicketRepositoryPort } from "./domain/ticket-repository.port";
import { PrismaTicketRepository } from "./infrastructure/prisma-ticket.repository";
import { TicketController } from "./presentation/ticket.controller";

@Module({
  imports: [AuthModule],
  controllers: [TicketController],
  providers: [
    TicketService,
    { provide: TICKET_REPOSITORY, useClass: PrismaTicketRepository },
    ...[ListTicketsUseCase, GetTicketDetailUseCase, UpdateTicketUseCase, SendTicketReplyUseCase].map((UseCase) => ({
      provide: UseCase,
      useFactory: (tickets: TicketRepositoryPort) => new UseCase(tickets),
      inject: [TICKET_REPOSITORY]
    }))
  ]
})
export class TicketsModule {}
