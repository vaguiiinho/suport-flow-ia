import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseFilters,
  UseGuards
} from "@nestjs/common";
import { AttendantSessionGuard } from "../../auth/presentation/attendant-session.guard";
import { CsrfGuard } from "../../auth/presentation/csrf.guard";
import { RequestLike } from "../../auth/presentation/http-types";
import { PermissionGuard, RequirePermission } from "../../auth/presentation/permission.guard";
import { TrustedOriginGuard } from "../../auth/presentation/trusted-origin.guard";
import { ChangeUserRoleUseCase } from "../application/change-user-role.use-case";
import { ChangeUserStatusUseCase } from "../application/change-user-status.use-case";
import { CreateUserUseCase } from "../application/create-user.use-case";
import { ListUsersUseCase } from "../application/list-users.use-case";
import { ResetUserPasswordUseCase } from "../application/reset-user-password.use-case";
import { UserExceptionFilter } from "./user-exception.filter";
import { ChangeUserRoleDto, ChangeUserStatusDto, CreateUserDto, ResetUserPasswordDto } from "./user.dto";

@Controller("users")
@UseGuards(AttendantSessionGuard, PermissionGuard)
@RequirePermission("USERS_MANAGE")
@UseFilters(UserExceptionFilter)
export class UserController {
  private readonly logger = new Logger(UserController.name);

  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly changeRole: ChangeUserRoleUseCase,
    private readonly changeStatus: ChangeUserStatusUseCase,
    private readonly resetPassword: ResetUserPasswordUseCase
  ) {}

  @Get()
  list(@Req() request: RequestLike) {
    return this.listUsers.execute({ organizationId: request.organizationContext!.organizationId });
  }

  @Post()
  @UseGuards(CsrfGuard, TrustedOriginGuard)
  async create(@Req() request: RequestLike, @Body() body: CreateUserDto) {
    const { organizationId, actorId } = this.scope(request);
    const user = await this.createUser.execute({ organizationId, ...body });
    this.logger.log(`User ${user.id} created as ${user.role} by ${actorId}`);
    return user;
  }

  @Patch(":id/role")
  @UseGuards(CsrfGuard, TrustedOriginGuard)
  async updateRole(
    @Req() request: RequestLike,
    @Param("id", new ParseUUIDPipe({ version: "4" })) userId: string,
    @Body() { role }: ChangeUserRoleDto
  ) {
    const scope = this.scope(request);
    const user = await this.changeRole.execute({ ...scope, userId, role });
    this.logger.log(`User ${user.id} set to ${user.role} by ${scope.actorId}`);
    return user;
  }

  @Patch(":id/status")
  @UseGuards(CsrfGuard, TrustedOriginGuard)
  async updateStatus(
    @Req() request: RequestLike,
    @Param("id", new ParseUUIDPipe({ version: "4" })) userId: string,
    @Body() { status }: ChangeUserStatusDto
  ) {
    const scope = this.scope(request);
    const user = await this.changeStatus.execute({ ...scope, userId, status });
    this.logger.log(`User ${user.id} set to ${user.status} by ${scope.actorId}`);
    return user;
  }

  @Patch(":id/password")
  @UseGuards(CsrfGuard, TrustedOriginGuard)
  async updatePassword(
    @Req() request: RequestLike,
    @Param("id", new ParseUUIDPipe({ version: "4" })) userId: string,
    @Body() { password }: ResetUserPasswordDto
  ) {
    const scope = this.scope(request);
    const user = await this.resetPassword.execute({ ...scope, userId, password });
    this.logger.log(`Password of user ${user.id} reset by ${scope.actorId}`);
    return user;
  }

  private scope(request: RequestLike): { organizationId: string; actorId: string } {
    const { organizationId, userId } = request.attendantSession!;
    return { organizationId, actorId: userId };
  }
}
