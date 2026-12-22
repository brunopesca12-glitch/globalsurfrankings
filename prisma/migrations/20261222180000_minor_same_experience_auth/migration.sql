-- Passwordless access, encrypted date of birth, passkeys, IP hits, constitution hash.
-- Existing password hashes are cleared. Accounts themselves are kept.

ALTER TABLE "User" ALTER COLUMN "passwordHash" SET DEFAULT '';
UPDATE "User" SET "passwordHash" = '';

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthDateEnc" TEXT;
ALTER TABLE "Athlete" ADD COLUMN IF NOT EXISTS "birthDateEnc" TEXT;
ALTER TABLE "Athlete" ADD COLUMN IF NOT EXISTS "homeBreak" TEXT NOT NULL DEFAULT '';
-- Athlete.birthDate stays NOT NULL. After encryption the column holds a placeholder, not the real date.

-- Former minors and pending guardian accounts use the platform like any adult.
UPDATE "User" SET "accountStatus" = 'ACTIVE' WHERE "accountStatus" = 'PENDING_GUARDIAN';
UPDATE "User" SET "publicOptIn" = true WHERE "signedUpMinor" = true;

CREATE TABLE IF NOT EXISTS "AuthIdentity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthIdentity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuthIdentity_provider_providerAccountId_key" ON "AuthIdentity"("provider", "providerAccountId");
CREATE INDEX IF NOT EXISTS "AuthIdentity_userId_idx" ON "AuthIdentity"("userId");

CREATE TABLE IF NOT EXISTS "PasskeyCredential" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "publicKey" BYTEA NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "transports" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasskeyCredential_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PasskeyCredential_credentialId_key" ON "PasskeyCredential"("credentialId");
CREATE INDEX IF NOT EXISTS "PasskeyCredential_userId_idx" ON "PasskeyCredential"("userId");

CREATE TABLE IF NOT EXISTS "IpHit" (
    "id" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IpHit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IpHit_createdAt_idx" ON "IpHit"("createdAt");
CREATE INDEX IF NOT EXISTS "IpHit_ip_action_createdAt_idx" ON "IpHit"("ip", "action", "createdAt");

CREATE TABLE IF NOT EXISTS "ConstitutionRevision" (
    "id" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConstitutionRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ConstitutionRevision_sha256_key" ON "ConstitutionRevision"("sha256");

ALTER TABLE "AuthIdentity" DROP CONSTRAINT IF EXISTS "AuthIdentity_userId_fkey";
ALTER TABLE "AuthIdentity" ADD CONSTRAINT "AuthIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PasskeyCredential" DROP CONSTRAINT IF EXISTS "PasskeyCredential_userId_fkey";
ALTER TABLE "PasskeyCredential" ADD CONSTRAINT "PasskeyCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Password reset tokens are unused once the platform keeps no password.
DROP TABLE IF EXISTS "PasswordResetToken";
