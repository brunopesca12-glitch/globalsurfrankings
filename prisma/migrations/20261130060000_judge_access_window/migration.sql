-- One row per judge and entry inside a 30-minute bucket. Existing rows stay null and are not rewritten.

ALTER TABLE "JudgeMinorVideoAccess" ADD COLUMN "windowStart" TIMESTAMP(3);

CREATE UNIQUE INDEX "JudgeMinorVideoAccess_userId_entryId_windowStart_key" ON "JudgeMinorVideoAccess"("userId", "entryId", "windowStart");
