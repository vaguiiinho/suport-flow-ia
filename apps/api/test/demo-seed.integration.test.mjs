import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DEMO_ARTICLES } from "../prisma/demo-knowledge.mjs";
import { seedDemoKnowledge, seedDemoUser } from "../prisma/demo-seed.mjs";
import { createPrismaClient } from "../src/infrastructure/prisma/prisma-client.ts";
import { CryptoPasswordHasher } from "../src/modules/auth/infrastructure/crypto-password-hasher.ts";

test("demo seed is idempotent and preserves attendant changes", async (context) => {
  const prisma = createPrismaClient();
  const { id: organizationId } = await prisma.organization.create({
    data: { name: "Demo seed", slug: `demo-seed-${randomUUID()}` }
  });
  context.after(async () => {
    await prisma.ingestionJob.deleteMany({ where: { organizationId } });
    await prisma.knowledgeSource.deleteMany({ where: { organizationId } });
    await prisma.user.deleteMany({ where: { organizationId } });
    await prisma.organization.delete({ where: { id: organizationId } });
    await prisma.$disconnect();
  });

  const email = "demo@supportflow.local";
  await seedDemoUser(prisma, organizationId, { email, password: "old" });
  await seedDemoUser(prisma, organizationId, { email, password: "demo" });
  const users = await prisma.user.findMany({ where: { organizationId } });
  assert.equal(users.length, 1);
  assert.equal(await new CryptoPasswordHasher().verify("demo", users[0].passwordHash), true);

  await seedDemoKnowledge(prisma, organizationId);
  const [deleted, failed] = await prisma.knowledgeSource.findMany({ where: { organizationId } });
  await prisma.knowledgeSource.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
  await prisma.knowledgeSource.update({ where: { id: failed.id }, data: { indexingStatus: "FAILED" } });
  await prisma.ingestionJob.updateMany({ where: { sourceId: failed.id }, data: { status: "FAILED", attempts: 1 } });

  await seedDemoKnowledge(prisma, organizationId);
  assert.equal(await prisma.knowledgeSource.count({ where: { organizationId } }), DEMO_ARTICLES.length);
  assert.equal(await prisma.ingestionJob.count({ where: { organizationId } }), DEMO_ARTICLES.length);
  assert.notEqual((await prisma.knowledgeSource.findUnique({ where: { id: deleted.id } })).deletedAt, null);
  const job = await prisma.ingestionJob.findFirst({ where: { sourceId: failed.id } });
  assert.deepEqual([job.status, job.attempts], ["PENDING", 0]);
});
