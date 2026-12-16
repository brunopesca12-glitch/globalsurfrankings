-- Art. 22 §1–§3. A member's mark, the fallen tag, the Keeper, and a revoked right to mark.
-- Joining stays free. The public log keeps the Keeper's decision (event type "decision", Art. 41).

CREATE TABLE "SubRankingKeeper" (
    "tag" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "appointedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubRankingKeeper_pkey" PRIMARY KEY ("tag")
);

CREATE TABLE "SubRankingMark" (
    "id" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "markerId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "SubRankingMark_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubRankingRemoval" (
    "id" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "fallenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appealRequestedAt" TIMESTAMP(3),
    "appealNote" TEXT NOT NULL DEFAULT '',
    "decision" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "restoredAt" TIMESTAMP(3),

    CONSTRAINT "SubRankingRemoval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubRankingMarkingBan" (
    "id" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedById" TEXT NOT NULL,

    CONSTRAINT "SubRankingMarkingBan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SubRankingMark_tag_markerId_targetId_key" ON "SubRankingMark"("tag", "markerId", "targetId");
CREATE INDEX "SubRankingMark_tag_targetId_idx" ON "SubRankingMark"("tag", "targetId");
CREATE UNIQUE INDEX "SubRankingRemoval_tag_athleteId_key" ON "SubRankingRemoval"("tag", "athleteId");
CREATE INDEX "SubRankingRemoval_tag_idx" ON "SubRankingRemoval"("tag");
CREATE UNIQUE INDEX "SubRankingMarkingBan_tag_athleteId_key" ON "SubRankingMarkingBan"("tag", "athleteId");
CREATE INDEX "SubRankingKeeper_userId_idx" ON "SubRankingKeeper"("userId");

ALTER TABLE "SubRankingKeeper" ADD CONSTRAINT "SubRankingKeeper_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubRankingMark" ADD CONSTRAINT "SubRankingMark_markerId_fkey" FOREIGN KEY ("markerId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubRankingMark" ADD CONSTRAINT "SubRankingMark_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubRankingRemoval" ADD CONSTRAINT "SubRankingRemoval_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubRankingMarkingBan" ADD CONSTRAINT "SubRankingMarkingBan_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
