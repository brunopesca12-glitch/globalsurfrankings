-- Desktop judging v3: the pairwise answers that confirmed a placement.
-- Additive. Ballots sealed before this table existed have no rows, and their canonical text stays college, entry, place.
CREATE TABLE "BallotPairAnswer" (
    "id" TEXT NOT NULL,
    "ballotId" TEXT NOT NULL,
    "neighborEntryId" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BallotPairAnswer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BallotPairAnswer_ballotId_neighborEntryId_key" ON "BallotPairAnswer"("ballotId", "neighborEntryId");
CREATE INDEX "BallotPairAnswer_ballotId_idx" ON "BallotPairAnswer"("ballotId");

ALTER TABLE "BallotPairAnswer" ADD CONSTRAINT "BallotPairAnswer_ballotId_fkey" FOREIGN KEY ("ballotId") REFERENCES "Ballot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
