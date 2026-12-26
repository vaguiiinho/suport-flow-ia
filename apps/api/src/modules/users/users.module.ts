import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PASSWORD_HASHER, PasswordHasherPort } from "../auth/domain/password-hasher.port";
import { ChangeUserRoleUseCase } from "./application/change-user-role.use-case";
import { ChangeUserStatusUseCase } from "./application/change-user-status.use-case";
import { CreateUserUseCase } from "./application/create-user.use-case";
import { ListUsersUseCase } from "./application/list-users.use-case";
import { UserRepositoryPort } from "./domain/user-repository.port";
import { PrismaUserRepository } from "./infrastructure/prisma-user.repository";
import { UserController } from "./presentation/user.controller";

@Module({
  imports: [AuthModule],
  controllers: [UserController],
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
    }
  ]
})
export class UsersModule {}
