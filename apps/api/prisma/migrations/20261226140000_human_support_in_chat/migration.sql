ALTER TYPE "MessageRole" ADD VALUE 'ATTENDANT';

ALTER TABLE "Message" ADD COLUMN "authorUserId" UUID;
ALTER TABLE "Message" ADD CONSTRAINT "Message_authorUserId_fkey"
  FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Message_authorUserId_idx" ON "Message"("authorUserId");

ALTER TABLE "AnonymousSession" ADD COLUMN "userId" UUID;
ALTER TABLE "AnonymousSession" ADD CONSTRAINT "AnonymousSession_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "AnonymousSession_userId_idx" ON "AnonymousSession"("userId");

-- Sessions from before this change have no owner, so anyone using the browser could read them.
UPDATE "AnonymousSession" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "revokedAt" IS NULL;
