import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { seedAdminUser } from "../prisma/admin-seed.mjs";
import { seedDemoUser } from "../prisma/demo-seed.mjs";
import { createPrismaClient } from "../src/infrastructure/prisma/prisma-client.ts";
import { CryptoPasswordHasher } from "../src/modules/auth/infrastructure/crypto-password-hasher.ts";

test("user seeds grant the right roles and retire old demo users", async (context) => {
  const prisma = createPrismaClient();
  const { id: organizationId } = await prisma.organization.create({
    data: { name: "User seed", slug: `user-seed-${randomUUID()}` }
  });
  context.after(async () => {
    await prisma.user.deleteMany({ where: { organizationId } });
    await prisma.organization.delete({ where: { id: organizationId } });
    await prisma.$disconnect();
  });
  const find = (email) => prisma.user.findUnique({ where: { organizationId_email: { organizationId, email } } });
  const access = async (email) => {
    const { role, status } = await find(email);
    return [role, status];
  };
  const hasher = new CryptoPasswordHasher();

  await assert.rejects(seedAdminUser(prisma, organizationId, { email: "new@example.com" }), /ADMIN_USER_PASSWORD/);
  await seedAdminUser(prisma, organizationId, { email: "new@example.com", password: "first-password" });
  await seedAdminUser(prisma, organizationId, { email: "new@example.com", password: "second-password" });
  assert.deepEqual(await access("new@example.com"), ["ADMIN", "ACTIVE"]);
  assert.equal(await hasher.verify("second-password", (await find("new@example.com")).passwordHash), true);

  const passwordHash = await hasher.hash("their-own-password");
  await prisma.user.create({ data: { organizationId, email: "agent@example.com", passwordHash } });
  await seedAdminUser(prisma, organizationId, { email: "agent@example.com" });
  assert.deepEqual(await access("agent@example.com"), ["ADMIN", "ACTIVE"]);
  assert.equal((await find("agent@example.com")).passwordHash, passwordHash);

  await seedDemoUser(prisma, organizationId, { email: "demo@supportflow.local", password: "demo" });
  await seedDemoUser(prisma, organizationId, { email: "demo", password: "demo" });
  assert.deepEqual(await access("demo@supportflow.local"), ["DEMO", "DISABLED"]);
  assert.deepEqual(await access("demo"), ["DEMO", "ACTIVE"]);
  for (const password of [undefined, "strong-password-1"]) {
    const promotion = seedAdminUser(prisma, organizationId, { email: "demo@supportflow.local", password });
    await assert.rejects(promotion, /demo user/);
  }
  assert.deepEqual(await access("demo@supportflow.local"), ["DEMO", "DISABLED"]);
  await seedDemoUser(prisma, organizationId, null);
  assert.deepEqual(await access("demo"), ["DEMO", "DISABLED"]);
  assert.deepEqual(await access("new@example.com"), ["ADMIN", "ACTIVE"]);
});
