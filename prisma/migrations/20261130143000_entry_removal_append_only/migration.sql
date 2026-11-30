-- Idempotent. UPDATE is always refused. DELETE is refused until retainUntil.
CREATE OR REPLACE FUNCTION entry_removal_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'EntryRemoval is append-only';
  END IF;
  IF TG_OP = 'DELETE' AND OLD."retainUntil" > NOW() THEN
    RAISE EXCEPTION 'EntryRemoval is append-only until retainUntil';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS entry_removal_guard ON "EntryRemoval";
CREATE TRIGGER entry_removal_guard
  BEFORE UPDATE OR DELETE ON "EntryRemoval"
  FOR EACH ROW
  EXECUTE FUNCTION entry_removal_guard();
