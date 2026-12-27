import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { CryptoPasswordHasher } from "../src/modules/auth/infrastructure/crypto-password-hasher";

const trustedOrigin = "http://localhost:3000";
const password = "permissions-password";

test("each role reaches only the routes it is allowed to use", async (context) => {
  process.env.DEFAULT_ORGANIZATION_SLUG = `permissions-http-${randomUUID()}`;
  process.env.AUTH_SECURITY_PEPPER = "permissions-http-pepper-with-at-least-thirty-two-characters";
  process.env.WEB_ORIGIN = trustedOrigin;
  process.env.COOKIE_SECURE = "false";
  const prisma = new PrismaService();
  await prisma.$connect();
  const { id: organizationId } = await prisma.organization.create({
    data: { name: "Permissions HTTP", slug: process.env.DEFAULT_ORGANIZATION_SLUG }
  });
  const passwordHash = await new CryptoPasswordHasher().hash(password);
  await prisma.user.createMany({
    data: [
      { organizationId, email: "admin@example.com", passwordHash, role: "ADMIN" },
      { organizationId, email: "agent@example.com", passwordHash, role: "ATTENDANT" },
      { organizationId, email: "customer@example.com", passwordHash, role: "CUSTOMER" },
      { organizationId, email: "demo", passwordHash, role: "DEMO" }
    ]
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  await app.listen(0, "127.0.0.1");
  const baseUrl = `${await app.getUrl()}/api/v1`;
  context.after(async () => {
    await app.close();
    await prisma.authEvent.deleteMany({ where: { organizationId } });
    await prisma.attendantSession.deleteMany({ where: { organizationId } });
    await prisma.user.deleteMany({ where: { organizationId } });
    await prisma.organization.delete({ where: { id: organizationId } });
    await prisma.$disconnect();
  });

  const login = (email: string) =>
    fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: trustedOrigin },
      body: JSON.stringify({ email, password })
    });
  assert.equal((await login("not valid")).status, 400);

  // Unknown ids and empty bodies: an allowed request stops at 400, 404 or 422 without writing anything.
  const id = randomUUID();
  const routes = {
    read: ["GET /knowledge/sources", "GET /knowledge/articles", `GET /knowledge/sources/${id}`, `GET /ingestion-jobs/${id}`],
    tickets: ["GET /tickets", `GET /tickets/${id}`, `PATCH /tickets/${id}`],
    manage: [
      "POST /knowledge/articles",
      `PATCH /knowledge/articles/${id}`,
      `DELETE /knowledge/articles/${id}`,
      "POST /knowledge/pdfs",
      `DELETE /knowledge/pdfs/${id}`,
      `POST /knowledge/${id}/reindex`
    ],
    users: ["GET /users", "POST /users", `PATCH /users/${id}/role`, `PATCH /users/${id}/status`, `PATCH /users/${id}/password`]
  };
  const roles = [
    { email: "admin@example.com", allowed: ["read", "tickets", "manage", "users"] },
    { email: "agent@example.com", allowed: ["read", "tickets"] },
    { email: "customer@example.com", allowed: [] },
    { email: "demo", allowed: [] }
  ];

  for (const { email, allowed } of roles) {
    const response = await login(email);
    assert.equal(response.status, 200);
    const { csrfToken } = (await response.json()) as { csrfToken: string };
    const headers = {
      cookie: response.headers.get("set-cookie")!.split(";", 1)[0]!,
      origin: trustedOrigin,
      "x-csrf-token": csrfToken
    };
    for (const [group, paths] of Object.entries(routes)) {
      for (const route of paths) {
        const [method, path] = route.split(" ");
        const { status } = await fetch(`${baseUrl}${path}`, { method, headers });
        assert.equal(status !== 403, allowed.includes(group), `${email} ${route}: ${status}`);
        assert.ok(status !== 401 && status < 500, `${email} ${route}: ${status}`);
      }
    }
    const session = await fetch(`${baseUrl}/auth/session`, { headers });
    const { user } = (await session.json()) as { user: { permissions: string[] } };
    assert.equal(user.permissions.length, allowed.length);
  }
});
