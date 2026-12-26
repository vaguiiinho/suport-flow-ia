import assert from "node:assert/strict";
import test from "node:test";
import { loginPath, safeNextPath } from "../lib/login-path.ts";

test("login path keeps the page the visitor asked for", () => {
  assert.equal(loginPath("/"), "/login");
  assert.equal(loginPath("/admin?status=OPEN&x=1"), "/login?next=%2Fadmin%3Fstatus%3DOPEN%26x%3D1");
  const next = new URL(loginPath("/admin?status=OPEN&x=1"), "http://localhost").searchParams.get("next");
  assert.equal(safeNextPath(next), "/admin?status=OPEN&x=1");
});

test("next path never leaves the site or loops back to the login page", () => {
  const unsafe = [
    undefined, "", ["/admin"], "admin", "https://evil.example", "//evil.example", "/\\evil.example",
    "/\t/evil.example", "/.//evil.example", "/x/..//evil.example", "javascript:alert(1)", "/login", "/login?next=/login"
  ];
  for (const value of unsafe) assert.equal(safeNextPath(value), "/", String(value));
});
