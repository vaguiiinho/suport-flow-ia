import { createHash, randomUUID } from "node:crypto";
import { DEMO_ARTICLES } from "./demo-knowledge.mjs";
import { hashPassword } from "./password.mjs";

// Must match INGESTION_STRATEGY_VERSION in knowledge.service.ts.
const INGESTION_STRATEGY_VERSION = "support-flow-ingestion-v1";

function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function readDemoConfig(environment) {
  const config = { user: null, knowledge: environment.DEMO_KNOWLEDGE_ENABLED?.trim() === "true" };
  if (environment.DEMO_USER_ENABLED?.trim() !== "true") return config;

  const email = (environment.DEMO_USER_EMAIL?.trim() || "demo").toLowerCase();
  const password = environment.DEMO_USER_PASSWORD || "demo";
  // Same formats as LoginIdentifier, which validates the login form.
  if (!/^([^\s@]+@[^\s@]+\.[^\s@]+|[a-z0-9][a-z0-9._-]{2,63})$/.test(email)) {
    throw new Error("DEMO_USER_EMAIL must be an email address or a username with 3 to 64 characters");
  }
  if (password.length > 128) throw new Error("DEMO_USER_PASSWORD must contain at most 128 characters");
  return { ...config, user: { email, password } };
}

// Keeps at most one demo user active: the given one, or none when the flag is off. Resets the password on every run,
// so the documented demo credentials always work while the flag is on.
export async function seedDemoUser(prisma, organizationId, user) {
  await prisma.user.updateMany({
    where: { organizationId, role: "DEMO", ...(user && { email: { not: user.email } }) },
    data: { status: "DISABLED" }
  });
  if (!user) return;

  const { email, password } = user;
  const passwordHash = await hashPassword(password);
  await prisma.user.upsert({
    where: { organizationId_email: { organizationId, email } },
    create: { organizationId, email, passwordHash, role: "DEMO", status: "ACTIVE" },
    update: { passwordHash, role: "DEMO", status: "ACTIVE" }
  });
  console.log(`Demo user ready: ${email}`);
}

// Creates the missing articles and queues them for the worker. Articles edited or deleted by an attendant are kept
// as they are. Failed ones are queued again.
export async function seedDemoKnowledge(prisma, organizationId) {
  let created = 0;
  let requeued = 0;

  for (const article of DEMO_ARTICLES) {
    const latest = await prisma.knowledgeSource.findFirst({
      where: { organizationId, familyId: article.familyId },
      orderBy: { version: "desc" }
    });

    if (!latest) {
      await createArticle(prisma, organizationId, article);
      created += 1;
    } else if (!latest.deletedAt && latest.indexingStatus === "FAILED") {
      await requeueArticle(prisma, latest.id);
      requeued += 1;
    }
  }

  console.log(`Demo knowledge base ready: ${created} created, ${requeued} queued again, ${DEMO_ARTICLES.length} total`);
}

async function createArticle(prisma, organizationId, { familyId, title, content, visibility }) {
  const id = randomUUID();
  const contentHash = sha256(content);
  await prisma.$transaction([
    prisma.knowledgeSource.create({
      data: { id, familyId, organizationId, type: "ARTICLE", title, content, visibility, contentHash, version: 1 }
    }),
    prisma.ingestionJob.create({
      data: {
        organizationId,
        sourceId: id,
        operation: "INDEX",
        idempotencyKey: sha256(`INDEX:${id}:${contentHash}:${INGESTION_STRATEGY_VERSION}`),
        strategyVersion: INGESTION_STRATEGY_VERSION
      }
    })
  ]);
}

async function requeueArticle(prisma, sourceId) {
  const job = await prisma.ingestionJob.findFirst({ where: { sourceId }, orderBy: { createdAt: "desc" } });
  if (job?.status !== "FAILED") return;
  await prisma.$transaction([
    prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "PENDING",
        attempts: 0,
        progress: 0,
        availableAt: new Date(),
        claimedAt: null,
        claimedBy: null,
        heartbeatAt: null,
        errorCode: null,
        errorMessage: null,
        completedAt: null
      }
    }),
    prisma.knowledgeSource.update({ where: { id: sourceId }, data: { indexingStatus: "PENDING" } })
  ]);
}
