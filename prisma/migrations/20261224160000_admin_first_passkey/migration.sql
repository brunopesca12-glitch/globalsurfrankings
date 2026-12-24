-- One-time staging enrollment for the first admin passkey. Only a token hash is stored.

CREATE TABLE IF NOT EXISTS "AdminFirstPasskeyEnrollment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdminFirstPasskeyEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdminFirstPasskeyEnrollment_tokenHash_key" ON "AdminFirstPasskeyEnrollment"("tokenHash");
CREATE INDEX IF NOT EXISTS "AdminFirstPasskeyEnrollment_userId_idx" ON "AdminFirstPasskeyEnrollment"("userId");
CREATE INDEX IF NOT EXISTS "AdminFirstPasskeyEnrollment_expiresAt_idx" ON "AdminFirstPasskeyEnrollment"("expiresAt");

ALTER TABLE "AdminFirstPasskeyEnrollment" DROP CONSTRAINT IF EXISTS "AdminFirstPasskeyEnrollment_userId_fkey";
ALTER TABLE "AdminFirstPasskeyEnrollment" ADD CONSTRAINT "AdminFirstPasskeyEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
