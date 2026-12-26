import assert from "node:assert/strict";
import test from "node:test";
import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { PasswordHasherPort } from "../../auth/domain/password-hasher.port";
import { UserRole } from "../../auth/domain/user-role";
import { UserRuleError } from "../domain/user-errors";
import { NewUser, UserRepositoryPort } from "../domain/user-repository.port";
import { User } from "../domain/user.entity";
import { ChangeUserRoleUseCase } from "./change-user-role.use-case";
import { ChangeUserStatusUseCase } from "./change-user-status.use-case";
import { CreateUserUseCase } from "./create-user.use-case";
import { ListUsersUseCase } from "./list-users.use-case";

const organizationId = "organization-a";

class MemoryUserRepository implements UserRepositoryPort {
  users: User[] = [];
  created: NewUser[] = [];

  async list(): Promise<User[]> {
    return this.users;
  }

  async create(input: NewUser): Promise<User> {
    this.created.push(input);
    return this.add(input.role, input.email.value, input.id);
  }

  async update(
    { actorId, userId }: Parameters<UserRepositoryPort["update"]>[0],
    change: Parameters<UserRepositoryPort["update"]>[1]
  ): Promise<User> {
    const find = (id: UniqueEntityId) => this.users.find((user) => user.id.equals(id))!;
    change(find(userId), find(actorId));
    return find(userId);
  }

  add(role: UserRole, login: string, id = UniqueEntityId.create()): User {
    const user = User.restore({ id, login, role, status: "ACTIVE", createdAt: new Date(0) });
    this.users.push(user);
    return user;
  }
}

const hasher: PasswordHasherPort = { hash: async (password) => `hashed:${password}`, verify: async () => false };

test("CreateUser stores a hashed password and the chosen role", async () => {
  const users = new MemoryUserRepository();
  const output = await new CreateUserUseCase(users, hasher).execute({
    organizationId,
    email: " Ana@Example.com ",
    password: "a-long-password",
    role: "CUSTOMER"
  });
  assert.deepEqual(output, {
    id: users.created[0]!.id.value,
    login: "ana@example.com",
    role: "CUSTOMER",
    status: "ACTIVE",
    createdAt: new Date(0).toISOString()
  });
  assert.equal(users.created[0]!.passwordHash, "hashed:a-long-password");
});

test("CreateUser rejects invalid input before writing", async () => {
  const users = new MemoryUserRepository();
  const useCase = new CreateUserUseCase(users, hasher);
  await assert.rejects(useCase.execute({ organizationId, email: "ana", password: "a-long-password", role: "CUSTOMER" }), UserRuleError);
  await assert.rejects(useCase.execute({ organizationId, email: "a@b.co", password: "short", role: "CUSTOMER" }), UserRuleError);
  assert.equal(users.created.length, 0);
});

test("ChangeUserRole, ChangeUserStatus and ListUsers return the updated user", async () => {
  const users = new MemoryUserRepository();
  const actorId = users.add("ADMIN", "admin@example.com").id.value;
  const userId = users.add("ATTENDANT", "ana@example.com").id.value;
  const scope = { organizationId, actorId, userId };

  assert.equal((await new ChangeUserRoleUseCase(users).execute({ ...scope, role: "ADMIN" })).role, "ADMIN");
  assert.equal((await new ChangeUserStatusUseCase(users).execute({ ...scope, status: "DISABLED" })).status, "DISABLED");
  const listed = await new ListUsersUseCase(users).execute({ organizationId });
  assert.deepEqual(
    listed.map(({ login, role, status }) => [login, role, status]),
    [
      ["admin@example.com", "ADMIN", "ACTIVE"],
      ["ana@example.com", "ADMIN", "DISABLED"]
    ]
  );
});
