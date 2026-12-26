import assert from "node:assert/strict";
import test from "node:test";
import { hasPermission, permissionsOf } from "./user-role";

test("only administrators manage users and the knowledge base", () => {
  assert.equal(hasPermission("ADMIN", "USERS_MANAGE"), true);
  assert.equal(hasPermission("ATTENDANT", "USERS_MANAGE"), false);
  assert.equal(hasPermission("ADMIN", "KNOWLEDGE_MANAGE"), true);
  assert.equal(hasPermission("ATTENDANT", "KNOWLEDGE_MANAGE"), false);
  assert.equal(hasPermission("ATTENDANT", "KNOWLEDGE_READ"), true);
  assert.equal(hasPermission("ATTENDANT", "TICKETS_MANAGE"), true);
});

test("the demo user has access to nothing besides the chat", () => {
  assert.deepEqual(permissionsOf("DEMO"), []);
});
