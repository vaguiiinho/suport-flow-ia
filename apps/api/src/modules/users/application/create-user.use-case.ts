import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { PasswordHasherPort } from "../../auth/domain/password-hasher.port";
import { Email } from "../domain/email.vo";
import { Password } from "../domain/password.vo";
import { UserRepositoryPort } from "../domain/user-repository.port";
import { InitialRole } from "../domain/user.entity";
import { toUserOutput, UserOutput } from "./user-output";

export interface CreateUserInput {
  organizationId: string;
  email: string;
  password: string;
  role: InitialRole;
}

export type CreateUserOutput = UserOutput;

export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort
  ) {}

  async execute(input: CreateUserInput): Promise<CreateUserOutput> {
    const email = Email.create(input.email);
    const password = Password.create(input.password);
    const user = await this.users.create({
      id: UniqueEntityId.create(),
      organizationId: input.organizationId,
      email,
      passwordHash: await this.passwordHasher.hash(password.value),
      role: input.role
    });
    return toUserOutput(user);
  }
}
