-- Separate migration: PostgreSQL cannot use a new enum value in the transaction that adds it.
-- The former default demo account has a public password and used to be a regular attendant.
UPDATE "User" SET "role" = 'DEMO' WHERE "email" = 'demo@supportflow.local';
