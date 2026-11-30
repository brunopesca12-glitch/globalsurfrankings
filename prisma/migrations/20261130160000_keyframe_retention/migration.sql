-- Additive. Old rows keep a null clock. The purge cron stamps them from createdAt.
ALTER TABLE "EntryKeyframe" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3);
ALTER TABLE "EntryKeyframe" ADD COLUMN IF NOT EXISTS "retainUntil" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "EntryKeyframe_retainUntil_idx" ON "EntryKeyframe"("retainUntil");
