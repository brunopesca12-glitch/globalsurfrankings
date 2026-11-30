-- The five-year clock is an absolute instant. A session TimeZone must not move it.
ALTER TABLE "EntryRemoval"
  ALTER COLUMN "retainUntil" TYPE timestamptz(3) USING "retainUntil" AT TIME ZONE 'UTC',
  ALTER COLUMN "purgeAfter" TYPE timestamptz(3) USING "purgeAfter" AT TIME ZONE 'UTC';

CREATE OR REPLACE FUNCTION entry_removal_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'EntryRemoval is append-only';
  END IF;
  -- CURRENT_TIMESTAMP is timestamptz, so this does not follow the session TimeZone.
  IF TG_OP = 'DELETE' AND OLD."retainUntil" > CURRENT_TIMESTAMP THEN
    RAISE EXCEPTION 'EntryRemoval is append-only until retainUntil';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- A REMOVED wave may keep its hash until the removal log is purged. A wave still in play stays unique.
DROP INDEX IF EXISTS "Entry_contentSha256_key";
DROP INDEX IF EXISTS "Entry_publicSha256_key";
CREATE UNIQUE INDEX "Entry_contentSha256_active_key" ON "Entry"("contentSha256") WHERE "status" <> 'REMOVED'::"EntryStatus";
CREATE UNIQUE INDEX "Entry_publicSha256_active_key" ON "Entry"("publicSha256") WHERE "status" <> 'REMOVED'::"EntryStatus";
