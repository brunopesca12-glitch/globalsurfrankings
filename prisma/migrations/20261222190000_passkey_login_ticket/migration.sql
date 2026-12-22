-- Single-use passkey login tickets. A credentials call with only a user id cannot open a session.

CREATE TABLE IF NOT EXISTS "PasskeyLoginTicket" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasskeyLoginTicket_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PasskeyLoginTicket_tokenHash_key" ON "PasskeyLoginTicket"("tokenHash");
CREATE INDEX IF NOT EXISTS "PasskeyLoginTicket_userId_idx" ON "PasskeyLoginTicket"("userId");
CREATE INDEX IF NOT EXISTS "PasskeyLoginTicket_expiresAt_idx" ON "PasskeyLoginTicket"("expiresAt");

ALTER TABLE "PasskeyLoginTicket" DROP CONSTRAINT IF EXISTS "PasskeyLoginTicket_userId_fkey";
ALTER TABLE "PasskeyLoginTicket" ADD CONSTRAINT "PasskeyLoginTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
