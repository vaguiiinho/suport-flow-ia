// Prisma no longer reads .env by itself. The seeds and tests get DATABASE_URL from here.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

/** Connection settings shared by the API, the seeds and the tests. */
export function prismaOptions() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");
  // The driver waits forever by default. This limits both opening a connection and waiting for a free one.
  return { adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 10_000 }) };
}

export function createPrismaClient(): PrismaClient {
  return new PrismaClient(prismaOptions());
}
