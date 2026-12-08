-- Additive only. The enveloped copy (GSR opening card, lower third, closing card) of an entry's wave.
-- Null until an envelope is rendered. The original upload (blobPath / bytes) is never changed.
ALTER TABLE "EntryMedia" ADD COLUMN IF NOT EXISTS "envelopedPath" TEXT;
