import assert from "node:assert/strict";
import test from "node:test";
import { readAdminConfig } from "./admin-seed.mjs";

test("administrator is optional and the password may be omitted", () => {
  assert.equal(readAdminConfig({}), null);
  assert.equal(readAdminConfig({ ADMIN_USER_EMAIL: "", ADMIN_USER_PASSWORD: "" }), null);
  assert.deepEqual(readAdminConfig({ ADMIN_USER_EMAIL: " Ana@Example.com " }), {
    email: "ana@example.com",
    password: undefined
  });
});

test("administrator settings are validated", () => {
  const password = "at-least-12-characters";
  assert.throws(() => readAdminConfig({ ADMIN_USER_PASSWORD: password }), /ADMIN_USER_EMAIL/);
  assert.throws(() => readAdminConfig({ ADMIN_USER_EMAIL: "admin", ADMIN_USER_PASSWORD: password }), /ADMIN_USER_EMAIL/);
  assert.throws(() => readAdminConfig({ ADMIN_USER_EMAIL: "a@b.co", ADMIN_USER_PASSWORD: "short" }), /ADMIN_USER_PASSWORD/);
});
