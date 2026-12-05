-- Additive only. Adds a nullable end date for the one-year ban (Constitution Art. 8 and Art. 38).
-- No drops, no renames, no backfill. Existing rows are left unchanged (bannedUntil stays NULL).
-- Application code treats a row with bannedAt set and bannedUntil null as expiring at
-- bannedAt + 1 year, without writing that date.
--
-- Proposed backfill (DO NOT RUN in this migration; for Kai's review only):
-- UPDATE "User"
--   SET "bannedUntil" = "bannedAt" + INTERVAL '1 year'
--   WHERE "bannedAt" IS NOT NULL AND "bannedUntil" IS NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "bannedUntil" TIMESTAMP(3);
