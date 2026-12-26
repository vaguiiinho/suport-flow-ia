import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { UserRepositoryPort } from "../domain/user-repository.port";
import { AssignableRole } from "../domain/user.entity";
import { toUserOutput, UserOutput } from "./user-output";

export interface ChangeUserRoleInput {
  organizationId: string;
  actorId: string;
  userId: string;
  role: AssignableRole;
}

export type ChangeUserRoleOutput = UserOutput;

export class ChangeUserRoleUseCase {
  constructor(private readonly users: UserRepositoryPort) {}

  async execute(input: ChangeUserRoleInput): Promise<ChangeUserRoleOutput> {
    const user = await this.users.update(
      {
        organizationId: input.organizationId,
        actorId: UniqueEntityId.create(input.actorId),
        userId: UniqueEntityId.create(input.userId)
      },
      (target, actor) => target.changeRole(input.role, actor)
    );
    return toUserOutput(user);
  }
}
