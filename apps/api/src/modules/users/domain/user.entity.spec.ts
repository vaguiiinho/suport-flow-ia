import assert from "node:assert/strict";
import test from "node:test";
import {
  InvalidUniqueEntityIdError,
  UniqueEntityId
} from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { Email } from "./email.vo";
import { Password } from "./password.vo";
import { NotAnAdministratorError, UserRuleError } from "./user-errors";
import { User, UserProps } from "./user.entity";

function user(props: Partial<UserProps> = {}): User {
  return User.restore({
    id: UniqueEntityId.create(),
    login: "ana@example.com",
    role: "ATTENDANT",
    status: "ACTIVE",
    createdAt: new Date(),
    ...props
  });
}

const rule = (code: UserRuleError["code"]) => (error: unknown) => error instanceof UserRuleError && error.code === code;

test("an administrator promotes, demotes, disables and enables another user", () => {
  const admin = user({ role: "ADMIN" });
  const target = user();
  target.changeRole("ADMIN", admin);
  assert.equal(target.role, "ADMIN");
  target.changeRole("ATTENDANT", admin);
  assert.equal(target.role, "ATTENDANT");
  target.changeRole("CUSTOMER", admin);
  assert.equal(target.role, "CUSTOMER");
  target.changeStatus("DISABLED", admin);
  assert.equal(target.status, "DISABLED");
  target.changeStatus("ACTIVE", admin);
  assert.equal(target.status, "ACTIVE");
});

test("only an active administrator manages users", () => {
  for (const actor of [user(), user({ role: "CUSTOMER" }), user({ role: "DEMO" }), user({ role: "ADMIN", status: "DISABLED" })]) {
    const target = user();
    assert.throws(() => target.changeRole("ADMIN", actor), NotAnAdministratorError);
    assert.throws(() => target.changeStatus("DISABLED", actor), NotAnAdministratorError);
    assert.deepEqual([target.role, target.status], ["ATTENDANT", "ACTIVE"]);
  }
});

test("administrators cannot change their own account", () => {
  const admin = user({ role: "ADMIN" });
  assert.throws(() => admin.changeRole("ATTENDANT", admin), rule("OWN_ACCOUNT"));
  assert.throws(() => admin.changeStatus("DISABLED", admin), rule("OWN_ACCOUNT"));
});

test("the demo account cannot be promoted or enabled", () => {
  const admin = user({ role: "ADMIN" });
  const demo = user({ role: "DEMO", status: "DISABLED" });
  assert.throws(() => demo.changeRole("ADMIN", admin), rule("DEMO_ACCOUNT"));
  assert.throws(() => demo.changeStatus("ACTIVE", admin), rule("DEMO_ACCOUNT"));
});

test("value objects normalize and validate their input", () => {
  assert.ok(Email.create(" Ana@Example.com ").equals(Email.create("ana@example.com")));
  for (const value of ["", "demo", "ana@example", `${"a".repeat(250)}@b.co`]) {
    assert.throws(() => Email.create(value), rule("EMAIL_INVALID"), value);
  }
  assert.ok(Password.create("x".repeat(12)).equals(Password.create("x".repeat(12))));
  for (const length of [0, 11, 129]) {
    assert.throws(() => Password.create("x".repeat(length)), rule("PASSWORD_INVALID"));
  }
  const id = UniqueEntityId.create();
  assert.ok(UniqueEntityId.create(id.value.toUpperCase()).equals(id));
  assert.equal(UniqueEntityId.create().equals(id), false);
  assert.throws(() => UniqueEntityId.create("00000000-0000-1000-8000-000000000000"), InvalidUniqueEntityIdError);
});
