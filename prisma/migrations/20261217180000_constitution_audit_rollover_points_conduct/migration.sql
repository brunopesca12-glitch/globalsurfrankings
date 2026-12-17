-- Constitution audit items 2, 3 and 6.
-- Additive and nullable: existing rows keep their current meaning.
-- DUTY marks a closed-week wave left unplaced for the judging duty.
-- bannedUntil is the end of a one-year ban. Null rows expire one year after bannedAt.
-- weeklyPlace is that week's standing. voidedAt marks a placed wave removed for proven fraud.

ALTER TYPE "HoldReason" ADD VALUE 'DUTY';

ALTER TABLE "User" ADD COLUMN "bannedUntil" TIMESTAMP(3);

ALTER TABLE "Entry" ADD COLUMN "weeklyPlace" INTEGER,
ADD COLUMN "voidedAt" TIMESTAMP(3);
