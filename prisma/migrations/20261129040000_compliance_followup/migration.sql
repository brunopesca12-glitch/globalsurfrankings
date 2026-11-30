-- Follow-up for the minors review. Drops the unused Big Wave flag.
-- Existing under-18 athletes are marked so turning 18 does not publish them.

ALTER TABLE "User" DROP COLUMN IF EXISTS "bigWave";
ALTER TABLE "User" ADD COLUMN "signedUpMinor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "publicOptIn" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" AS u
SET "signedUpMinor" = true
FROM "Athlete" AS a
WHERE a."userId" = u."id"
  AND a."birthDate" > (CURRENT_DATE - INTERVAL '18 years');

ALTER TYPE "GuardianTokenPurpose" ADD VALUE IF NOT EXISTS 'MANAGE';

ALTER TABLE "Guardian" ADD COLUMN "legalName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Guardian" ADD COLUMN "relationship" TEXT NOT NULL DEFAULT '';

ALTER TABLE "GuardianConsent" ADD COLUMN "consentTextHash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GuardianConsent" ADD COLUMN "choices" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GuardianConsent" ADD COLUMN "guardianName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GuardianConsent" ADD COLUMN "relationship" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GuardianConsent" ADD COLUMN "purgeAfter" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "GuardianConsent" ADD COLUMN "revokedAt" TIMESTAMP(3);

CREATE INDEX "GuardianConsent_purgeAfter_idx" ON "GuardianConsent"("purgeAfter");

CREATE TABLE "DobAudit" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "actorId" TEXT NOT NULL,
    "previousBirth" TEXT NOT NULL,
    "nextBirth" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DobAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DobAudit_userId_idx" ON "DobAudit"("userId");
