-- Additive. Existing athletes can change display name once immediately.
ALTER TABLE "Athlete" ADD COLUMN IF NOT EXISTS "displayNameChangedAt" TIMESTAMP(3);
