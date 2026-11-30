-- Keep a minimized audit row when the judge or the entry is deleted.
-- New columns are nullable. Existing rows are not rewritten.

ALTER TABLE "JudgeMinorVideoAccess" DROP CONSTRAINT "JudgeMinorVideoAccess_userId_fkey";
ALTER TABLE "JudgeMinorVideoAccess" DROP CONSTRAINT "JudgeMinorVideoAccess_entryId_fkey";

ALTER TABLE "JudgeMinorVideoAccess" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "JudgeMinorVideoAccess" ALTER COLUMN "entryId" DROP NOT NULL;

ALTER TABLE "JudgeMinorVideoAccess" ADD COLUMN "judgeHash" TEXT;
ALTER TABLE "JudgeMinorVideoAccess" ADD COLUMN "entryHash" TEXT;
ALTER TABLE "JudgeMinorVideoAccess" ADD COLUMN "purgeAfter" TIMESTAMP(3);

ALTER TABLE "JudgeMinorVideoAccess" ADD CONSTRAINT "JudgeMinorVideoAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JudgeMinorVideoAccess" ADD CONSTRAINT "JudgeMinorVideoAccess_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "JudgeMinorVideoAccess_purgeAfter_idx" ON "JudgeMinorVideoAccess"("purgeAfter");
