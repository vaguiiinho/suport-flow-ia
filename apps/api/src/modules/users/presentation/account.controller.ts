import { Body, Controller, HttpCode, HttpStatus, Logger, Patch, Req, UseFilters, UseGuards } from "@nestjs/common";
import { AttendantSessionGuard } from "../../auth/presentation/attendant-session.guard";
import { CsrfGuard } from "../../auth/presentation/csrf.guard";
import { readNetworkIdentity, RequestLike } from "../../auth/presentation/http-types";
import { TrustedOriginGuard } from "../../auth/presentation/trusted-origin.guard";
import { ChangeOwnPasswordUseCase } from "../application/change-own-password.use-case";
import { UserExceptionFilter } from "./user-exception.filter";
import { ChangeOwnPasswordDto } from "./user.dto";

/** What signed-in users do with their own account. It needs no permission. */
@Controller("account")
@UseFilters(UserExceptionFilter)
export class AccountController {
  private readonly logger = new Logger(AccountController.name);

  constructor(private readonly changePassword: ChangeOwnPasswordUseCase) {}

  @Patch("password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AttendantSessionGuard, CsrfGuard, TrustedOriginGuard)
  async updatePassword(@Req() request: RequestLike, @Body() body: ChangeOwnPasswordDto): Promise<void> {
    const { id, organizationId, userId, user } = request.attendantSession!;
    await this.changePassword.execute({
      organizationId,
      userId,
      sessionId: id,
      login: user.email,
      role: user.role,
      networkIdentity: readNetworkIdentity(request),
      ...body
    });
    this.logger.log(`User ${userId} changed their password`);
  }
}
