import assert from "node:assert/strict";
import test from "node:test";
import { passwordErrorMessage, validatePasswordChange } from "../lib/password.ts";

test("checks the new password before sending it", () => {
  const valid = { currentPassword: "current-password", newPassword: "another-password", confirmation: "another-password" };
  assert.equal(validatePasswordChange(valid), undefined);
  assert.match(validatePasswordChange({ ...valid, currentPassword: "" }), /senha atual/);
  assert.match(validatePasswordChange({ ...valid, newPassword: "short" }), /12 a 128/);
  assert.match(validatePasswordChange({ ...valid, newPassword: "current-password" }), /diferente/);
  assert.match(validatePasswordChange({ ...valid, confirmation: "typo" }), /confirmação/);
});

test("password errors are readable", () => {
  assert.match(passwordErrorMessage(422, "CURRENT_PASSWORD_INVALID"), /incorreta/);
  assert.match(passwordErrorMessage(422, "MANAGED_ACCOUNT"), /servidor/);
  assert.match(passwordErrorMessage(429, "TOO_MANY_ATTEMPTS"), /Aguarde/);
  assert.match(passwordErrorMessage(500), /Tente novamente/);
});
