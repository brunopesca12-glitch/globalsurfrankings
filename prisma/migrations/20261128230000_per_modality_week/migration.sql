-- One wave per athlete, per modality (theme), per ISO week. Wave Pool is included.
-- publicSha256 is the SHA-256 of the remuxed public file.
-- Both hashes stay on Entry when the private original is purged.
-- Additive only. Existing rows are not rewritten.

ALTER TABLE "Entry" ADD COLUMN "publicSha256" TEXT;

CREATE UNIQUE INDEX "Entry_publicSha256_key" ON "Entry"("publicSha256");

CREATE UNIQUE INDEX "Entry_athleteId_themeId_isoYear_isoWeek_key"
ON "Entry"("athleteId", "themeId", "isoYear", "isoWeek");
