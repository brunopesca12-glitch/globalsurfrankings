-- Additive only (Kai 09/12 13:15). One row per user with the sub-rankings picked on the Subrankings page,
-- in the order added. Staging only for now; production needs Bruno's final go.
CREATE TABLE "SubRankingPick" (
    "userId" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubRankingPick_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "SubRankingPick" ADD CONSTRAINT "SubRankingPick_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
