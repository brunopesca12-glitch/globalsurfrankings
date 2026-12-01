-- Additive. Older waves keep a null version and empty confirmation lines.
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "confirmationVersion" TEXT;
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "surferConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "surferConfirmationText" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "unpublishedConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "unpublishedConfirmationText" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "ownerConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "ownerConfirmationText" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "windowConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "windowConfirmationText" TEXT NOT NULL DEFAULT '';
