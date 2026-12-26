import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Not env("DATABASE_URL"), which fails when it is missing: "prisma generate" runs without a database in the image build.
  datasource: { url: process.env.DATABASE_URL ?? "" }
});
