import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { CryptoPasswordHasher } from "../src/modules/auth/infrastructure/crypto-password-hasher";

const trustedOrigin = "http://localhost:3000";
const password = "users-http-password";

type UserBody = { id: string; login: string; role: string; status: string; code?: string };

test("administrators manage the users of their own organization", async (context) => {
  process.env.DEFAULT_ORGANIZATION_SLUG = `users-http-${randomUUID()}`;
  process.env.AUTH_SECURITY_PEPPER = "users-http-pepper-with-at-least-thirty-two-characters";
  process.env.WEB_ORIGIN = trustedOrigin;
  process.env.COOKIE_SECURE = "false";
  const prisma = new PrismaService();
  await prisma.$connect();
  const { id: organizationId } = await prisma.organization.create({
    data: { name: "Users HTTP", slug: process.env.DEFAULT_ORGANIZATION_SLUG }
  });
  const { id: foreignOrganizationId } = await prisma.organization.create({
    data: { name: "Users HTTP B", slug: `${process.env.DEFAULT_ORGANIZATION_SLUG}-b` }
  });
  const passwordHash = await new CryptoPasswordHasher().hash(password);
  const seed = (email: string, role: "ADMIN" | "DEMO" | "ATTENDANT", organization = organizationId) =>
    prisma.user.create({ data: { organizationId: organization, email, passwordHash, role } });
  const admin = await seed("admin@example.com", "ADMIN");
  const demo = await seed("demo", "DEMO");
  const foreign = await seed("foreign@example.com", "ATTENDANT", foreignOrganizationId);

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  await app.listen(0, "127.0.0.1");
  const baseUrl = `${await app.getUrl()}/api/v1`;
  context.after(async () => {
    await app.close();
    const where = { organizationId: { in: [organizationId, foreignOrganizationId] } };
    await prisma.authEvent.deleteMany({ where });
    await prisma.anonymousSession.deleteMany({ where });
    await prisma.conversation.deleteMany({ where });
    await prisma.attendantSession.deleteMany({ where });
    await prisma.user.deleteMany({ where });
    await prisma.organization.deleteMany({ where: { id: where.organizationId } });
    await prisma.$disconnect();
  });

  async function login(email: string, secret = password) {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: trustedOrigin },
      body: JSON.stringify({ email, password: secret })
    });
    if (response.status !== 200) return { status: response.status, call: undefined! };
    const { csrfToken } = (await response.json()) as { csrfToken: string };
    const headers = {
      "content-type": "application/json",
      cookie: response.headers.get("set-cookie")!.split(";", 1)[0]!,
      origin: trustedOrigin,
      "x-csrf-token": csrfToken
    };
    const call = async (method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => {
      const result = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...headers, ...extra },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await result.text();
      return { status: result.status, body: (text ? JSON.parse(text) : {}) as UserBody & UserBody[] };
    };
    return { status: 200, call };
  }

  const { call } = await login("admin@example.com");

  const created = await call("POST", "/users", { email: " Ana@Example.com ", password, role: "ATTENDANT" });
  assert.equal(created.status, 201);
  assert.deepEqual([created.body.login, created.body.role, created.body.status], ["ana@example.com", "ATTENDANT", "ACTIVE"]);
  const ana = created.body.id;

  const duplicate = await call("POST", "/users", { email: "ana@example.com", password, role: "CUSTOMER" });
  assert.deepEqual([duplicate.status, duplicate.body.code], [409, "EMAIL_IN_USE"]);
  const weak = await call("POST", "/users", { email: "bia@example.com", password: "short", role: "CUSTOMER" });
  assert.deepEqual([weak.status, weak.body.code], [422, "PASSWORD_INVALID"]);
  for (const role of ["ADMIN", "DEMO", undefined]) {
    assert.equal((await call("POST", "/users", { email: "bia@example.com", password, role })).status, 400, role);
  }
  assert.equal((await call("POST", "/users", { email: "c@example.com", password, role: "CUSTOMER" }, { "x-csrf-token": "wrong" })).status, 403);

  const list = await call("GET", "/users");
  assert.deepEqual(list.body.map((user) => user.login), ["admin@example.com", "ana@example.com", "demo"]);
  assert.equal(JSON.stringify(list.body).includes("scrypt"), false);

  // The session opened before the promotion gets the new access right away.
  const anaSession = await login("ana@example.com");
  assert.equal((await anaSession.call("GET", "/users")).status, 403);
  assert.equal((await call("PATCH", `/users/${ana}/role`, { role: "ADMIN" })).body.role, "ADMIN");
  assert.equal((await anaSession.call("GET", "/users")).status, 200);

  const rejected = async (path: string, body: unknown, status: number, code?: string) => {
    const response = await call("PATCH", path, body);
    assert.deepEqual([response.status, response.body.code], [status, code], path);
  };
  await rejected(`/users/${admin.id}/role`, { role: "ATTENDANT" }, 422, "OWN_ACCOUNT");
  await rejected(`/users/${admin.id}/status`, { status: "DISABLED" }, 422, "OWN_ACCOUNT");
  await rejected(`/users/${demo.id}/role`, { role: "ADMIN" }, 422, "DEMO_ACCOUNT");
  await rejected(`/users/${foreign.id}/role`, { role: "ADMIN" }, 404, "USER_NOT_FOUND");
  await rejected(`/users/${ana}/role`, { role: "DEMO" }, 400);

  // A customer signs in, reaches only the chat, and loses the panel access right after being changed back.
  const customer = await call("POST", "/users", { email: "cliente@example.com", password, role: "CUSTOMER" });
  assert.deepEqual([customer.status, customer.body.role], [201, "CUSTOMER"]);
  const customerSession = await login("cliente@example.com");
  assert.equal((await customerSession.call("POST", "/anonymous-sessions")).status, 201);
  assert.equal((await customerSession.call("GET", "/tickets")).status, 403);
  assert.equal((await call("PATCH", `/users/${customer.body.id}/role`, { role: "ATTENDANT" })).body.role, "ATTENDANT");
  assert.equal((await customerSession.call("GET", "/tickets")).status, 200);
  assert.equal((await call("PATCH", `/users/${customer.body.id}/role`, { role: "CUSTOMER" })).body.role, "CUSTOMER");
  assert.equal((await customerSession.call("GET", "/tickets")).status, 403);

  // Changing the own password keeps this session, ends the others and replaces the old password.
  const otherDevice = await login("cliente@example.com");
  const change = (currentPassword: string, newPassword: string, session = customerSession, extra = {}) =>
    session.call("PATCH", "/account/password", { currentPassword, newPassword }, extra);
  const wrong = await change("not-the-password", "a-brand-new-password");
  assert.deepEqual([wrong.status, wrong.body.code], [422, "CURRENT_PASSWORD_INVALID"]);
  assert.equal((await change(password, "a-brand-new-password", customerSession, { "x-csrf-token": "wrong" })).status, 403);
  assert.equal((await otherDevice.call("GET", "/auth/session")).status, 200);
  assert.equal((await change(password, "a-brand-new-password")).status, 204);
  assert.equal((await customerSession.call("GET", "/auth/session")).status, 200);
  assert.equal((await otherDevice.call("GET", "/auth/session")).status, 401);
  assert.equal((await login("cliente@example.com")).status, 401);
  assert.equal((await login("cliente@example.com", "a-brand-new-password")).status, 200);
  // A reset by an administrator ends every session of the user.
  const reset = await call("PATCH", `/users/${customer.body.id}/password`, { password: "a-temporary-password" });
  assert.deepEqual([reset.status, reset.body.login, JSON.stringify(reset.body).includes("scrypt")], [200, "cliente@example.com", false]);
  assert.equal((await customerSession.call("GET", "/auth/session")).status, 401);
  assert.equal((await login("cliente@example.com", "a-brand-new-password")).status, 401);
  const restored = await login("cliente@example.com", "a-temporary-password");
  assert.equal((await change("a-temporary-password", "a-brand-new-password", restored)).status, 204);
  await rejected(`/users/${admin.id}/password`, { password: "a-temporary-password" }, 422, "OWN_ACCOUNT");
  await rejected(`/users/${demo.id}/password`, { password: "a-temporary-password" }, 422, "DEMO_ACCOUNT");
  await rejected(`/users/${foreign.id}/password`, { password: "a-temporary-password" }, 404, "USER_NOT_FOUND");
  await rejected(`/users/${customer.body.id}/password`, { password: "short" }, 422, "PASSWORD_INVALID");

  // The attempts here and on the login page share one limit.
  for (let attempt = 0; attempt < 2; attempt += 1) await change("not-the-password", "yet-another-password", restored);
  const blocked = await change("a-brand-new-password", "yet-another-password", restored);
  assert.deepEqual([blocked.status, blocked.body.code], [429, "TOO_MANY_ATTEMPTS"]);
  assert.equal((await login("cliente@example.com", "a-brand-new-password")).status, 429);

  // Disabling ends the open sessions for good: enabling the user again does not bring them back.
  assert.equal((await call("PATCH", `/users/${ana}/status`, { status: "DISABLED" })).body.status, "DISABLED");
  assert.equal((await anaSession.call("GET", "/users")).status, 401);
  assert.equal((await login("ana@example.com")).status, 401);
  // Same as a login that read the user before the disabling and stored the session after it.
  await prisma.attendantSession.updateMany({ where: { userId: ana }, data: { revokedAt: null } });
  assert.equal((await call("PATCH", `/users/${ana}/status`, { status: "ACTIVE" })).body.status, "ACTIVE");
  assert.equal((await anaSession.call("GET", "/users")).status, 401);

  // Two administrators demoting each other at the same time: exactly one succeeds.
  const second = await login("ana@example.com");
  for (let round = 0; round < 5; round += 1) {
    const results = await Promise.all([
      call("PATCH", `/users/${ana}/role`, { role: "ATTENDANT" }),
      second.call("PATCH", `/users/${admin.id}/role`, { role: "ATTENDANT" })
    ]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 403]);
    assert.equal(await prisma.user.count({ where: { organizationId, role: "ADMIN", status: "ACTIVE" } }), 1);
    await prisma.user.updateMany({ where: { id: { in: [admin.id, ana] } }, data: { role: "ADMIN" } });
  }
});
