-- Log when a judge opens a minor's video from an open assigned pair.
-- Existing rows are left as they are.

CREATE TABLE "JudgeMinorVideoAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JudgeMinorVideoAccess_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "JudgeMinorVideoAccess_userId_entryId_idx" ON "JudgeMinorVideoAccess"("userId", "entryId");

ALTER TABLE "JudgeMinorVideoAccess" ADD CONSTRAINT "JudgeMinorVideoAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JudgeMinorVideoAccess" ADD CONSTRAINT "JudgeMinorVideoAccess_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
