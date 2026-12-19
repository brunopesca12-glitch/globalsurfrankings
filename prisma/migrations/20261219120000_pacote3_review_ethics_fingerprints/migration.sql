-- Pacote 3: PENDING_REVIEW stays out of judging; ethics alerts are additive;
-- reference frames and removed-wave fingerprints. Safe for prisma migrate deploy.

ALTER TYPE "HoldReason" ADD VALUE 'REVIEW';

ALTER TABLE "Entry" ADD COLUMN "ethicsAlert" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Entry" ADD COLUMN "ethicsNote" TEXT NOT NULL DEFAULT '';

CREATE TABLE "AthleteReferenceFrame" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "sourceEntryId" TEXT,

    CONSTRAINT "AthleteReferenceFrame_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AthleteReferenceFrame_athleteId_position_key" ON "AthleteReferenceFrame"("athleteId", "position");

ALTER TABLE "AthleteReferenceFrame" ADD CONSTRAINT "AthleteReferenceFrame_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RemovedWaveFingerprint" (
    "id" TEXT NOT NULL,
    "contentSha256" TEXT,
    "publicSha256" TEXT,
    "frameHashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RemovedWaveFingerprint_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RemovedWaveFingerprint_contentSha256_idx" ON "RemovedWaveFingerprint"("contentSha256");
CREATE INDEX "RemovedWaveFingerprint_publicSha256_idx" ON "RemovedWaveFingerprint"("publicSha256");
