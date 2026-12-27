import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { PasswordHasherPort } from "../../auth/domain/password-hasher.port";
import { Password } from "../domain/password.vo";
import { UserRuleError } from "../domain/user-errors";
import { UserRepositoryPort } from "../domain/user-repository.port";
import { toUserOutput, UserOutput } from "./user-output";

export interface ResetUserPasswordInput {
  organizationId: string;
  actorId: string;
  userId: string;
  password: string;
}

export type ResetUserPasswordOutput = UserOutput;

export class ResetUserPasswordUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
    private readonly managedLogin?: string
  ) {}

  async execute(input: ResetUserPasswordInput): Promise<ResetUserPasswordOutput> {
    const password = Password.create(input.password);
    const user = await this.users.update(
      {
        organizationId: input.organizationId,
        actorId: UniqueEntityId.create(input.actorId),
        userId: UniqueEntityId.create(input.userId)
      },
      (target, actor) => {
        target.assertPasswordResettableBy(actor);
        // The next start of the API would silently bring the old password back.
        if (target.login === this.managedLogin) {
          throw new UserRuleError("MANAGED_ACCOUNT", "The password of this account is set by the server configuration");
        }
      },
      await this.passwordHasher.hash(password.value)
    );
    return toUserOutput(user);
  }
}
