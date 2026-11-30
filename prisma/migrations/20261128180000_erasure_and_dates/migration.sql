-- Vote hashes stay after the judge's account is deleted. The judge id does not.
ALTER TABLE "VoteCommit" DROP CONSTRAINT "VoteCommit_comparisonId_fkey";
ALTER TABLE "VoteCommit" DROP CONSTRAINT "VoteCommit_userId_fkey";

ALTER TABLE "VoteCommit" ALTER COLUMN "comparisonId" DROP NOT NULL;
ALTER TABLE "VoteCommit" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "VoteCommit" ADD CONSTRAINT "VoteCommit_comparisonId_fkey" FOREIGN KEY ("comparisonId") REFERENCES "BallotComparison"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VoteCommit" ADD CONSTRAINT "VoteCommit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
