-- Idempotent. A conduct case keeps the account id as text and is not deleted with the user.
ALTER TABLE "ConductCase" ADD COLUMN IF NOT EXISTS "subjectUserId" TEXT;
UPDATE "ConductCase" SET "subjectUserId" = "userId" WHERE "subjectUserId" IS NULL;
ALTER TABLE "ConductCase" ALTER COLUMN "subjectUserId" SET NOT NULL;
ALTER TABLE "ConductCase" DROP CONSTRAINT IF EXISTS "ConductCase_userId_fkey";
ALTER TABLE "ConductCase" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "ConductCase" ADD CONSTRAINT "ConductCase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The BAN decision note is stored with the append-only removal row.
ALTER TABLE "EntryRemoval" ADD COLUMN IF NOT EXISTS "decisionNote" TEXT NOT NULL DEFAULT '';

-- The compliance cron stamps an open deletion request after 15 days. It does not send mail.
ALTER TABLE "DataRequest" ADD COLUMN IF NOT EXISTS "overdueRecordedAt" TIMESTAMP(3);
