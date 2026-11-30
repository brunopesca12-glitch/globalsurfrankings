-- A minor's signup tick is an acknowledgement, not acceptance of the Terms.
-- Existing rows are left as they are. No backfill.

ALTER TABLE "User" ADD COLUMN "minorAcknowledgedAt" TIMESTAMP(3);
