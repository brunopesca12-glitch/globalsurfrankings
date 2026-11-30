-- AlterTable
ALTER TABLE "User" ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspensionReason" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Entry" ADD COLUMN "surferLicenseAt" TIMESTAMP(3),
ADD COLUMN "surferLicenseVersion" TEXT,
ADD COLUMN "filmerLicenseAt" TIMESTAMP(3),
ADD COLUMN "filmerLicenseVersion" TEXT;

-- CreateTable
CREATE TABLE "PrivateFootage" (
    "entryId" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "storedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retainUntil" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivateFootage_pkey" PRIMARY KEY ("entryId")
);

-- CreateEnum
CREATE TYPE "ConductStatus" AS ENUM ('OPEN', 'DEFENSE', 'DECIDED');
CREATE TYPE "ConductDecision" AS ENUM ('RESTORE', 'BAN');

-- CreateTable
CREATE TABLE "ConductCase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entryId" TEXT,
    "flagId" TEXT,
    "status" "ConductStatus" NOT NULL DEFAULT 'OPEN',
    "noticeSentAt" TIMESTAMP(3),
    "defenseDueAt" TIMESTAMP(3) NOT NULL,
    "defenseText" TEXT NOT NULL DEFAULT '',
    "defenseAt" TIMESTAMP(3),
    "decision" "ConductDecision",
    "decisionReason" TEXT NOT NULL DEFAULT '',
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConductCase_pkey" PRIMARY KEY ("id")
);

-- CreateEnum
CREATE TYPE "DataRequestKind" AS ENUM ('DELETION', 'ACCESS', 'CORRECTION');
CREATE TYPE "DataRequestStatus" AS ENUM ('OPEN', 'DONE');

-- CreateTable
CREATE TABLE "DataRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "DataRequestKind" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "status" "DataRequestStatus" NOT NULL DEFAULT 'OPEN',
    "emailSent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "DataRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrivateFootage_retainUntil_idx" ON "PrivateFootage"("retainUntil");
CREATE INDEX "ConductCase_userId_idx" ON "ConductCase"("userId");
CREATE INDEX "ConductCase_status_idx" ON "ConductCase"("status");
CREATE INDEX "DataRequest_status_idx" ON "DataRequest"("status");
CREATE INDEX "DataRequest_userId_idx" ON "DataRequest"("userId");

ALTER TABLE "PrivateFootage" ADD CONSTRAINT "PrivateFootage_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConductCase" ADD CONSTRAINT "ConductCase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DataRequest" ADD CONSTRAINT "DataRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
