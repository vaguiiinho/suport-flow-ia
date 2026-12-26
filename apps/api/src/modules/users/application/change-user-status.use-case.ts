import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { UserRepositoryPort } from "../domain/user-repository.port";
import { UserStatus } from "../domain/user.entity";
import { toUserOutput, UserOutput } from "./user-output";

export interface ChangeUserStatusInput {
  organizationId: string;
  actorId: string;
  userId: string;
  status: UserStatus;
}

export type ChangeUserStatusOutput = UserOutput;

export class ChangeUserStatusUseCase {
  constructor(private readonly users: UserRepositoryPort) {}

  async execute(input: ChangeUserStatusInput): Promise<ChangeUserStatusOutput> {
    const user = await this.users.update(
      {
        organizationId: input.organizationId,
        actorId: UniqueEntityId.create(input.actorId),
        userId: UniqueEntityId.create(input.userId)
      },
      (target, actor) => target.changeStatus(input.status, actor)
    );
    return toUserOutput(user);
  }
}
