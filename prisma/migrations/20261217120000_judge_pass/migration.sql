-- A judge can skip one wave for themselves (conflict of interest). It is not a sealed judgment.
CREATE TABLE "JudgePass" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JudgePass_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "JudgePass_userId_entryId_key" ON "JudgePass"("userId", "entryId");
CREATE INDEX "JudgePass_entryId_idx" ON "JudgePass"("entryId");

ALTER TABLE "JudgePass" ADD CONSTRAINT "JudgePass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JudgePass" ADD CONSTRAINT "JudgePass_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
