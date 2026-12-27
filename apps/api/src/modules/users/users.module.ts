import { Module } from "@nestjs/common";
import { AUTH_CONFIG, AuthConfig } from "../auth/application/auth-config";
import { AuthService } from "../auth/application/auth.service";
import { AuthModule } from "../auth/auth.module";
import { PASSWORD_HASHER, PasswordHasherPort } from "../auth/domain/password-hasher.port";
import { ChangeOwnPasswordUseCase } from "./application/change-own-password.use-case";
import { ChangeUserRoleUseCase } from "./application/change-user-role.use-case";
import { ChangeUserStatusUseCase } from "./application/change-user-status.use-case";
import { CreateUserUseCase } from "./application/create-user.use-case";
import { ListUsersUseCase } from "./application/list-users.use-case";
import { ResetUserPasswordUseCase } from "./application/reset-user-password.use-case";
import { UserRepositoryPort } from "./domain/user-repository.port";
import { PrismaUserRepository } from "./infrastructure/prisma-user.repository";
import { AccountController } from "./presentation/account.controller";
import { UserController } from "./presentation/user.controller";

@Module({
  imports: [AuthModule],
  controllers: [UserController, AccountController],
  providers: [
    PrismaUserRepository,
    ...[ListUsersUseCase, ChangeUserRoleUseCase, ChangeUserStatusUseCase].map((UseCase) => ({
      provide: UseCase,
      useFactory: (users: UserRepositoryPort) => new UseCase(users),
      inject: [PrismaUserRepository]
    })),
    {
      provide: CreateUserUseCase,
      useFactory: (users: UserRepositoryPort, hasher: PasswordHasherPort) => new CreateUserUseCase(users, hasher),
      inject: [PrismaUserRepository, PASSWORD_HASHER]
    },
    {
      provide: ResetUserPasswordUseCase,
      useFactory: (users: UserRepositoryPort, hasher: PasswordHasherPort, config: AuthConfig) =>
        new ResetUserPasswordUseCase(users, hasher, config.managedLogin),
      inject: [PrismaUserRepository, PASSWORD_HASHER, AUTH_CONFIG]
    },
    {
      provide: ChangeOwnPasswordUseCase,
      useFactory: (users: UserRepositoryPort, hasher: PasswordHasherPort, auth: AuthService, config: AuthConfig) =>
        new ChangeOwnPasswordUseCase(users, hasher, auth, config.managedLogin),
      inject: [PrismaUserRepository, PASSWORD_HASHER, AuthService, AUTH_CONFIG]
    }
  ]
})
export class UsersModule {}
