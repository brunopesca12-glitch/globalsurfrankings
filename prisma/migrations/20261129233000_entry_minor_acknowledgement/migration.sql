-- A minor's entry tick is an acknowledgement on the entry, not acceptance on the account.
-- Existing rows are left as they are. No backfill.

ALTER TABLE "Entry" ADD COLUMN "minorAcknowledgedAt" TIMESTAMP(3);
