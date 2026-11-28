-- Guardian consent for surfers aged 13–17. Existing accounts stay ACTIVE.
-- GuardianConsent is kept when the user is deleted (ON DELETE SET NULL).

CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'PENDING_GUARDIAN');
CREATE TYPE "GuardianTokenPurpose" AS ENUM ('ACCEPT', 'DELETE');

ALTER TABLE "User" ADD COLUMN "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "User" ADD COLUMN "birthDate" DATE;
ALTER TABLE "User" ADD COLUMN "bigWave" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" AS u
SET "birthDate" = a."birthDate"
FROM "Athlete" AS a
WHERE a."userId" = u."id" AND u."birthDate" IS NULL;

CREATE TABLE "Guardian" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "signupBand" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Guardian_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Guardian_userId_key" ON "Guardian"("userId");

ALTER TABLE "Guardian" ADD CONSTRAINT "Guardian_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "GuardianConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guardianId" TEXT,
    "guardianEmail" TEXT NOT NULL,
    "termsVersion" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL,
    "subjectEmailHash" TEXT NOT NULL,
    "signupBand" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuardianConsent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GuardianConsent_userId_idx" ON "GuardianConsent"("userId");
CREATE INDEX "GuardianConsent_subjectEmailHash_idx" ON "GuardianConsent"("subjectEmailHash");

ALTER TABLE "GuardianConsent" ADD CONSTRAINT "GuardianConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "GuardianConsent" ADD CONSTRAINT "GuardianConsent_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "Guardian"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "GuardianToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purpose" "GuardianTokenPurpose" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuardianToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GuardianToken_tokenHash_key" ON "GuardianToken"("tokenHash");
CREATE INDEX "GuardianToken_userId_purpose_idx" ON "GuardianToken"("userId", "purpose");

ALTER TABLE "GuardianToken" ADD CONSTRAINT "GuardianToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EmailOutbox" (
    "id" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "lastError" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "EmailOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmailOutbox_sentAt_idx" ON "EmailOutbox"("sentAt");
