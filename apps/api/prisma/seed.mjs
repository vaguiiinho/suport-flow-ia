// The client is TypeScript, so this script needs the API to be built first.
import { createPrismaClient } from "../dist/infrastructure/prisma/prisma-client.js";
import { createHmac } from "node:crypto";
import { readAdminConfig, seedAdminUser } from "./admin-seed.mjs";
import { readDemoConfig, seedDemoKnowledge, seedDemoUser } from "./demo-seed.mjs";
import { hashPassword } from "./password.mjs";

const prisma = createPrismaClient();

function readSetting(name, fallback) {
  const value = process.env[name]?.trim();
  return value || fallback;
}

async function main() {
  const slug = readSetting("DEFAULT_ORGANIZATION_SLUG", "support-flow");
  const name = readSetting("DEFAULT_ORGANIZATION_NAME", "SupportFlow");

  const admin = readAdminConfig(process.env);
  const demo = readDemoConfig(process.env);
  if (admin && admin.email === demo.user?.email) {
    throw new Error("ADMIN_USER_EMAIL and DEMO_USER_EMAIL must be different users");
  }

  const organization = await prisma.organization.upsert({
    where: { slug },
    create: { slug, name },
    update: { name, active: true }
  });

  console.log(`Default organization ready: ${organization.slug}`);

  // The bootstrap only creates the first user of the organization, so it must run before the demo user exists.
  await bootstrapAttendant(organization);

  if (admin) await seedAdminUser(prisma, organization.id, admin);
  await seedDemoUser(prisma, organization.id, demo.user);
  if (demo.knowledge) await seedDemoKnowledge(prisma, organization.id);
}

async function bootstrapAttendant(organization) {
  const bootstrapEmail = process.env.BOOTSTRAP_ATTENDANT_EMAIL?.trim().toLowerCase();
  const bootstrapPassword = process.env.BOOTSTRAP_ATTENDANT_PASSWORD;

  if (!bootstrapEmail && !bootstrapPassword) {
    return;
  }

  if (!bootstrapEmail || !bootstrapPassword) {
    throw new Error("BOOTSTRAP_ATTENDANT_EMAIL and BOOTSTRAP_ATTENDANT_PASSWORD must be provided together");
  }

  if (!/^\S+@\S+\.\S+$/.test(bootstrapEmail)) {
    throw new Error("BOOTSTRAP_ATTENDANT_EMAIL must be a valid email address");
  }

  if (bootstrapPassword.length < 12 || bootstrapPassword.length > 128) {
    throw new Error("BOOTSTRAP_ATTENDANT_PASSWORD must contain between 12 and 128 characters");
  }

  const pepper = process.env.AUTH_SECURITY_PEPPER;
  if (!pepper || pepper.length < 32) {
    throw new Error("AUTH_SECURITY_PEPPER must contain at least 32 characters when bootstrapping an attendant");
  }

  const passwordHash = await hashPassword(bootstrapPassword);
  const subjectHash = createHmac("sha256", pepper).update(bootstrapEmail).digest("hex");

  const created = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`attendant-bootstrap:${organization.id}`}))`;
    const existingUsers = await transaction.user.count({ where: { organizationId: organization.id } });
    if (existingUsers > 0) return false;

    const user = await transaction.user.create({
      data: {
        organizationId: organization.id,
        email: bootstrapEmail,
        passwordHash,
        status: "ACTIVE"
      }
    });

    await transaction.authEvent.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        type: "ATTENDANT_BOOTSTRAPPED",
        subjectHash,
        networkHash: createHmac("sha256", pepper).update("network:bootstrap").digest("hex")
      }
    });

    return true;
  });

  console.log(
    created
      ? "Initial attendant created successfully"
      : "Attendant bootstrap skipped: the organization already has a user"
  );
}

main()
  .catch((error) => {
    console.error("Failed to seed the default organization", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
