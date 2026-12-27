import assert from "node:assert/strict";
import test from "node:test";
import { ACTIONS, actionsFor, canResetPassword, userErrorMessage, validateNewUser } from "../lib/user.ts";

const user = (values) => ({ id: "ana", login: "ana@example.com", role: "ATTENDANT", status: "ACTIVE", ...values });

test("offers only the actions the API accepts", () => {
  assert.deepEqual(actionsFor(user(), "me"), ["MAKE_ADMIN", "MAKE_CUSTOMER", "DISABLE"]);
  assert.deepEqual(actionsFor(user({ role: "ADMIN" }), "me"), ["MAKE_ATTENDANT", "DISABLE"]);
  assert.deepEqual(actionsFor(user({ role: "CUSTOMER" }), "me"), ["MAKE_ATTENDANT", "DISABLE"]);
  assert.deepEqual(actionsFor(user({ status: "DISABLED" }), "me"), ["ENABLE"]);
  assert.deepEqual(actionsFor(user({ role: "ADMIN" }), "ana"), []);
  assert.deepEqual(actionsFor(user({ role: "DEMO" }), "me"), []);
  assert.deepEqual([ACTIONS.MAKE_ADMIN.path, ACTIONS.MAKE_ADMIN.body], ["role", { role: "ADMIN" }]);
});

test("offers the password reset only where it is useful", () => {
  assert.equal(canResetPassword(user({ role: "CUSTOMER" }), "me"), true);
  assert.equal(canResetPassword(user(), "ana"), false);
  assert.equal(canResetPassword(user({ role: "DEMO" }), "me"), false);
  assert.equal(canResetPassword(user({ status: "DISABLED" }), "me"), false);
});

test("new user follows the API rules", () => {
  assert.equal(validateNewUser({ email: " ana@example.com ", password: "x".repeat(12) }), undefined);
  assert.match(validateNewUser({ email: "ana", password: "x".repeat(12) }), /e-mail/);
  assert.match(validateNewUser({ email: "ana@example.com", password: "short" }), /12 a 128/);
});

test("user errors are readable", () => {
  assert.match(userErrorMessage(409, "EMAIL_IN_USE"), /Já existe/);
  assert.match(userErrorMessage(422, "OWN_ACCOUNT"), /própria conta/);
  assert.match(userErrorMessage(422, "MANAGED_ACCOUNT"), /servidor/);
  assert.match(userErrorMessage(403), /permissão/);
  assert.match(userErrorMessage(500), /Tente novamente/);
});
