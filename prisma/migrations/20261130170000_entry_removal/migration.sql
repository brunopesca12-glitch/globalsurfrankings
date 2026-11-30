-- Adds hash columns to the desk log. Does not create a second table and does not rewrite old rows.
ALTER TABLE "EntryRemoval" ADD COLUMN "contentSha256" TEXT;
ALTER TABLE "EntryRemoval" ADD COLUMN "publicSha256" TEXT;
ALTER TABLE "EntryRemoval" ADD COLUMN "frameHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "EntryRemoval" ADD COLUMN "purgeAfter" TIMESTAMP(3);
CREATE INDEX "EntryRemoval_purgeAfter_idx" ON "EntryRemoval"("purgeAfter");
