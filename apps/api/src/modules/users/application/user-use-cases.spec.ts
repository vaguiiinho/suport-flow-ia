import assert from "node:assert/strict";
import test from "node:test";
import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { PasswordHasherPort } from "../../auth/domain/password-hasher.port";
import { UserRole } from "../../auth/domain/user-role";
import { NotAnAdministratorError, UserRuleError } from "../domain/user-errors";
import { NewUser, UserRepositoryPort } from "../domain/user-repository.port";
import { User } from "../domain/user.entity";
import { InvalidCredentialsError, LoginRateLimitedError } from "../../auth/domain/auth-errors";
import { ChangeOwnPasswordUseCase } from "./change-own-password.use-case";
import { ChangeUserRoleUseCase } from "./change-user-role.use-case";
import { ChangeUserStatusUseCase } from "./change-user-status.use-case";
import { CreateUserUseCase } from "./create-user.use-case";
import { ListUsersUseCase } from "./list-users.use-case";
import { ResetUserPasswordUseCase } from "./reset-user-password.use-case";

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

  resetHash?: string;
  passwordChanges: Parameters<UserRepositoryPort["changePassword"]>[0][] = [];
  async changePassword(input: Parameters<UserRepositoryPort["changePassword"]>[0]): Promise<boolean> {
    this.passwordChanges.push(input);
    return input.verifiedHash === "hashed:current-password";
  }

  async update(
    { actorId, userId }: Parameters<UserRepositoryPort["update"]>[0],
    change: Parameters<UserRepositoryPort["update"]>[1],
    passwordHash?: string
  ): Promise<User> {
    const find = (id: UniqueEntityId) => this.users.find((user) => user.id.equals(id))!;
    change(find(userId), find(actorId));
    this.resetHash = passwordHash;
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

test("ChangeOwnPassword verifies the current password and keeps only this session", async () => {
  const users = new MemoryUserRepository();
  const userId = UniqueEntityId.create().value;
  let verified = 0;
  const credentials = {
    verifyCredentials: async (_organization: string, _login: string, password: string) => {
      verified += 1;
      if (password === "blocked") throw new LoginRateLimitedError(900);
      if (password === "wrong") throw new InvalidCredentialsError("Invalid credentials");
      return { passwordHash: `hashed:${password}` };
    }
  };
  const useCase = new ChangeOwnPasswordUseCase(users, hasher, credentials, "root@example.com");
  const input = {
    organizationId,
    userId,
    sessionId: "session-a",
    login: "ana@example.com",
    role: "CUSTOMER" as UserRole,
    networkIdentity: "127.0.0.1",
    currentPassword: "current-password",
    newPassword: "another-password"
  };
  const rejected = (change: Partial<typeof input>, code: string) =>
    assert.rejects(useCase.execute({ ...input, ...change }), (error) => error instanceof UserRuleError && error.code === code);

  await rejected({ role: "DEMO" }, "DEMO_ACCOUNT");
  await rejected({ login: "root@example.com" }, "MANAGED_ACCOUNT");
  await rejected({ newPassword: "short" }, "PASSWORD_INVALID");
  assert.equal(verified, 0);
  await rejected({ currentPassword: "wrong" }, "CURRENT_PASSWORD_INVALID");
  await rejected({ newPassword: "current-password" }, "PASSWORD_UNCHANGED");
  await assert.rejects(useCase.execute({ ...input, currentPassword: "blocked" }), LoginRateLimitedError);
  assert.equal(users.passwordChanges.length, 0);
  // Somebody else changed the password between the check and the update.
  await rejected({ currentPassword: "stale-password" }, "CURRENT_PASSWORD_INVALID");

  users.passwordChanges = [];
  await useCase.execute(input);
  const [change] = users.passwordChanges;
  assert.deepEqual([change?.userId.value, change?.passwordHash, change?.keepSessionId], [userId, "hashed:another-password", "session-a"]);
});

test("ResetUserPassword replaces the password of another user", async () => {
  const users = new MemoryUserRepository();
  const admin = users.add("ADMIN", "admin@example.com").id.value;
  const root = users.add("ADMIN", "root@example.com").id.value;
  const demo = users.add("DEMO", "demo").id.value;
  const ana = users.add("CUSTOMER", "ana@example.com").id.value;
  const useCase = new ResetUserPasswordUseCase(users, hasher, "root@example.com");
  const input = { organizationId, actorId: admin, userId: ana, password: "temporary-password" };
  const rejected = (change: Partial<typeof input>, code: string) =>
    assert.rejects(useCase.execute({ ...input, ...change }), (error) => error instanceof UserRuleError && error.code === code);

  await rejected({ password: "short" }, "PASSWORD_INVALID");
  await rejected({ userId: admin }, "OWN_ACCOUNT");
  await rejected({ userId: demo }, "DEMO_ACCOUNT");
  await rejected({ userId: root }, "MANAGED_ACCOUNT");
  await assert.rejects(useCase.execute({ ...input, actorId: ana, userId: admin }), NotAnAdministratorError);
  assert.equal(users.resetHash, undefined);
  assert.equal((await useCase.execute(input)).login, "ana@example.com");
  assert.equal(users.resetHash, "hashed:temporary-password");
});
