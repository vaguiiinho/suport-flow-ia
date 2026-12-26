import assert from "node:assert/strict";
import test from "node:test";
import { InvalidLoginIdentifierError } from "./auth-errors";
import { LoginIdentifier } from "./login-identifier.vo";

test("accepts an email address or a username and normalizes it", () => {
  assert.equal(LoginIdentifier.create(" Demo ").value, "demo");
  assert.equal(LoginIdentifier.create(" Ana@Example.com ").value, "ana@example.com");
  assert.ok(LoginIdentifier.create("DEMO").equals(LoginIdentifier.create("demo")));
  assert.equal(LoginIdentifier.create("demo").equals(LoginIdentifier.create("other")), false);
});

test("rejects malformed identifiers", () => {
  for (const value of ["", "ab", "demo user", "demo@", "@example.com", "ana@example", "-demo", `${"a".repeat(250)}@b.co`]) {
    assert.throws(() => LoginIdentifier.create(value), InvalidLoginIdentifierError, value);
  }
});
