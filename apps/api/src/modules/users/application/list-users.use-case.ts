import { UserRepositoryPort } from "../domain/user-repository.port";
import { toUserOutput, UserOutput } from "./user-output";

export interface ListUsersInput {
  organizationId: string;
}

export type ListUsersOutput = UserOutput[];

export class ListUsersUseCase {
  constructor(private readonly users: UserRepositoryPort) {}

  async execute(input: ListUsersInput): Promise<ListUsersOutput> {
    return (await this.users.list(input.organizationId)).map(toUserOutput);
  }
}
