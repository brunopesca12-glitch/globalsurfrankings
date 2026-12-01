-- Additive. Existing ballots start at zero reversals.
ALTER TABLE "Ballot" ADD COLUMN IF NOT EXISTS "reversalCount" INTEGER NOT NULL DEFAULT 0;
