-- The locale and the exact text the guardian saw. Existing rows are not rewritten.

ALTER TABLE "GuardianConsent" ADD COLUMN "consentLocale" TEXT;
ALTER TABLE "GuardianConsent" ADD COLUMN "shownText" TEXT;
