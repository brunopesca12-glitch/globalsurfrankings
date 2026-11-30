-- The guardian's license for a minor's videos, and the minor's fact ticks.
-- Existing rows are left as they are. No backfill.

ALTER TABLE "GuardianConsent" ADD COLUMN "licenseText" TEXT;
ALTER TABLE "GuardianConsent" ADD COLUMN "licenseVersion" TEXT;

ALTER TABLE "Entry" ADD COLUMN "surferAcknowledgedAt" TIMESTAMP(3);
ALTER TABLE "Entry" ADD COLUMN "filmerAcknowledgedAt" TIMESTAMP(3);
