import { hashPassword } from "./password.mjs";

export function readAdminConfig(environment) {
  const email = environment.ADMIN_USER_EMAIL?.trim().toLowerCase();
  const password = environment.ADMIN_USER_PASSWORD || undefined;
  if (!email && !password) return null;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_USER_EMAIL must be a valid email address");
  }
  if (password && (password.length < 12 || password.length > 128)) {
    throw new Error("ADMIN_USER_PASSWORD must contain between 12 and 128 characters");
  }
  return { email, password };
}

// Creates the administrator or promotes an existing user. A password in the environment replaces the current one on
// every run; without it, an existing user keeps their own.
export async function seedAdminUser(prisma, organizationId, { email, password }) {
  const where = { organizationId_email: { organizationId, email } };
  const access = { role: "ADMIN", status: "ACTIVE" };
  const existing = await prisma.user.findUnique({ where });
  // Demo accounts have a public password and may have open sessions, which would gain administrator access.
  if (existing?.role === "DEMO") throw new Error("ADMIN_USER_EMAIL must not be a demo user");

  if (password) {
    const passwordHash = await hashPassword(password);
    await prisma.user.upsert({
      where,
      create: { organizationId, email, passwordHash, ...access },
      update: { passwordHash, ...access }
    });
  } else {
    if (!existing) {
      throw new Error("ADMIN_USER_PASSWORD is required because the user in ADMIN_USER_EMAIL does not exist yet");
    }
    await prisma.user.update({ where, data: access });
  }
  console.log(`Administrator ready: ${email}`);
}
