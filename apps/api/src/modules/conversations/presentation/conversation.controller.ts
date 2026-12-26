import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Req, UseFilters, UseGuards } from "@nestjs/common";
import { DomainExceptionFilter } from "../../../shared/presentation/domain-exception.filter";
import { AnonymousSessionGuard } from "../../auth/presentation/anonymous-session.guard";
import { RequestLike } from "../../auth/presentation/http-types";
import { TrustedOriginGuard } from "../../auth/presentation/trusted-origin.guard";
import { ConversationService } from "../application/conversation.service";
import { ListVisitorMessagesUseCase } from "../application/list-visitor-messages.use-case";
import { SendMessageDto } from "./send-message.dto";

@Controller("conversations")
@UseFilters(DomainExceptionFilter)
export class ConversationController {
  constructor(
    private readonly service: ConversationService,
    private readonly listVisitorMessages: ListVisitorMessagesUseCase
  ) {}

  @Get(":conversationId/messages")
  @UseGuards(AnonymousSessionGuard)
  list(@Param("conversationId", new ParseUUIDPipe({ version: "4" })) conversationId: string, @Req() request: RequestLike) {
    return this.listVisitorMessages.execute({ context: request.organizationContext!, conversationId });
  }

  @Post(":conversationId/messages")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AnonymousSessionGuard, TrustedOriginGuard)
  send(
    @Param("conversationId", new ParseUUIDPipe({ version: "4" })) conversationId: string,
    @Body() body: SendMessageDto,
    @Req() request: RequestLike
  ) {
    return this.service.sendMessage(request.organizationContext!, conversationId, body.content, request.requestId);
  }
}
