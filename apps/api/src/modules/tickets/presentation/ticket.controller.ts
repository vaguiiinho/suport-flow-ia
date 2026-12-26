import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseFilters, UseGuards } from "@nestjs/common";
import { DomainExceptionFilter } from "../../../shared/presentation/domain-exception.filter";
import { AnonymousSessionGuard } from "../../auth/presentation/anonymous-session.guard";
import { AttendantSessionGuard } from "../../auth/presentation/attendant-session.guard";
import { CsrfGuard } from "../../auth/presentation/csrf.guard";
import { RequestLike } from "../../auth/presentation/http-types";
import { PermissionGuard, RequirePermission } from "../../auth/presentation/permission.guard";
import { TrustedOriginGuard } from "../../auth/presentation/trusted-origin.guard";
import { GetTicketDetailUseCase } from "../application/get-ticket-detail.use-case";
import { ListTicketsUseCase } from "../application/list-tickets.use-case";
import { SendTicketReplyUseCase } from "../application/send-ticket-reply.use-case";
import { TicketService } from "../application/ticket.service";
import { UpdateTicketUseCase } from "../application/update-ticket.use-case";
import { TicketPriority, TicketStatus } from "../domain/ticket-repository.port";
import { CreateTicketDto } from "./create-ticket.dto";
import { ReplyTicketDto } from "./reply-ticket.dto";
import { UpdateTicketDto } from "./update-ticket.dto";

const ticketId = new ParseUUIDPipe({ version: "4" });

@Controller("tickets")
@UseFilters(DomainExceptionFilter)
export class TicketController {
  constructor(
    private readonly service: TicketService,
    private readonly listTickets: ListTicketsUseCase,
    private readonly getDetail: GetTicketDetailUseCase,
    private readonly updateTicket: UpdateTicketUseCase,
    private readonly sendReply: SendTicketReplyUseCase
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AnonymousSessionGuard, TrustedOriginGuard)
  create(@Body() body: CreateTicketDto, @Headers("idempotency-key") idempotencyKey: string | undefined, @Req() request: RequestLike) {
    return this.service.createConfirmed(request.organizationContext!, { ...body, idempotencyKey: idempotencyKey ?? "" });
  }

  @Get()
  @RequirePermission("TICKETS_MANAGE")
  @UseGuards(AttendantSessionGuard, PermissionGuard)
  list(@Query("status") status: TicketStatus | undefined, @Query("priority") priority: TicketPriority | undefined, @Req() request: RequestLike) {
    return this.listTickets.execute({ organizationId: request.organizationContext!.organizationId, status, priority });
  }

  @Get(":ticketId")
  @RequirePermission("TICKETS_MANAGE")
  @UseGuards(AttendantSessionGuard, PermissionGuard)
  find(@Param("ticketId", ticketId) id: string, @Req() request: RequestLike) {
    return this.getDetail.execute({ organizationId: request.organizationContext!.organizationId, ticketId: id });
  }

  @Post(":ticketId/messages")
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission("TICKETS_MANAGE")
  @UseGuards(AttendantSessionGuard, PermissionGuard, CsrfGuard, TrustedOriginGuard)
  reply(@Param("ticketId", ticketId) id: string, @Body() { content }: ReplyTicketDto, @Req() request: RequestLike) {
    return this.sendReply.execute({ ...this.scope(request), ticketId: id, content });
  }

  @Patch(":ticketId")
  @RequirePermission("TICKETS_MANAGE")
  @UseGuards(AttendantSessionGuard, PermissionGuard, CsrfGuard, TrustedOriginGuard)
  update(@Param("ticketId", ticketId) id: string, @Body() body: UpdateTicketDto, @Req() request: RequestLike) {
    const { status, priority, category } = body;
    return this.updateTicket.execute({ ...this.scope(request), ticketId: id, status, priority, category });
  }

  private scope(request: RequestLike): { organizationId: string; actorUserId: string } {
    const { organizationId, userId } = request.attendantSession!;
    return { organizationId, actorUserId: userId };
  }
}
