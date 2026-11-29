// Creates an extra attendant user (or resets the password of an existing one).
//
// Usage (inside the api container):
//   docker compose exec \
//     -e USER_EMAIL=demo@example.com \
//     -e USER_PASSWORD='at-least-12-characters' \
//     [-e USER_RESET_PASSWORD=true] \
//     api node ./prisma/create-user.mjs
//
// Credentials come from environment variables instead of CLI arguments so the
// password does not show up in the process list.
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const COST = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), derivedKey.toString("base64url")].join("$");
}

function readInput(environment) {
  const email = environment.USER_EMAIL?.trim().toLowerCase();
  const password = environment.USER_PASSWORD;
  const resetPassword = environment.USER_RESET_PASSWORD === "true";
  const organizationSlug = environment.DEFAULT_ORGANIZATION_SLUG?.trim() || "support-flow";

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("USER_EMAIL must be a valid email address");
  }
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("USER_PASSWORD must contain between 12 and 128 characters");
  }

  return { email, password, resetPassword, organizationSlug };
}

async function main() {
  const { email, password, resetPassword, organizationSlug } = readInput(process.env);
  const prisma = new PrismaClient();

  try {
    const organization = await prisma.organization.findUnique({ where: { slug: organizationSlug } });
    if (!organization) {
      throw new Error(`Organization "${organizationSlug}" not found. Run the seed first.`);
    }

    const existing = await prisma.user.findUnique({
      where: { organizationId_email: { organizationId: organization.id, email } }
    });

    if (existing && !resetPassword) {
      throw new Error(`User ${email} already exists. Set USER_RESET_PASSWORD=true to reset the password.`);
    }

    const passwordHash = await hashPassword(password);

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, status: "ACTIVE" }
      });
      console.log(`Password reset and user activated: ${email}`);
      return;
    }

    await prisma.user.create({
      data: { organizationId: organization.id, email, passwordHash, status: "ACTIVE" }
    });
    console.log(`User created: ${email} (organization ${organization.slug})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(`Failed to create user: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
