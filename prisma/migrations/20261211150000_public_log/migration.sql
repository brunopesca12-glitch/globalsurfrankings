-- Pacote nº 4, Fase 1 (instr. 1 and 2): the public log.
-- Three insert-only tables. No foreign key points at a working table, so erasing an account or a
-- wave never cascades into the log (Apêndice B: hashes and public decisions are permanent).

-- Exactly the rows of Apêndice A (Art. 50). Mirrors lib/public-log/event-types.ts.
CREATE TYPE "PublicLogEventType" AS ENUM (
  'submission',
  'claim',
  'confirmation',
  'wave_withdrawal',
  'stack_admission',
  'judge_assignment',
  'ballot_commitment',
  'ballot_opening',
  'judging_duty_fulfilled',
  'eye_verification',
  'result',
  'penalty',
  'decision',
  'round_rules_version',
  'governance_proposal',
  'governance_vote',
  'settlement_file',
  'key_rotation'
);

-- One row per state change, written in the same transaction as the change.
-- "id" is the insertion order only (a rolled-back transaction leaves a hole in a sequence).
-- The public, gap-free number ("seq") is given by the sealer in "PublicLogSeq".
CREATE TABLE "PublicLogEvent" (
  "id"          BIGSERIAL PRIMARY KEY,
  "type"        "PublicLogEventType" NOT NULL,
  "tsUtc"       TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  -- The exact RFC 8785 text that was hashed. Text, not jsonb, so the bytes never change.
  "content"     TEXT NOT NULL,
  "contentHash" CHAR(64) NOT NULL CHECK ("contentHash" ~ '^[0-9a-f]{64}$')
);

-- Gap-free public numbering, given once by the sealer (one sealer at a time, advisory lock).
CREATE TABLE "PublicLogSeq" (
  "seq"     BIGINT PRIMARY KEY CHECK ("seq" >= 1),
  "eventId" BIGINT NOT NULL UNIQUE REFERENCES "PublicLogEvent"("id"),
  "blockN"  INTEGER NOT NULL
);
CREATE INDEX "PublicLogSeq_blockN_idx" ON "PublicLogSeq"("blockN");

-- Signed blocks. n = 0 is the genesis block.
CREATE TABLE "PublicLogBlock" (
  "n"                  INTEGER PRIMARY KEY CHECK ("n" >= 0),
  "prev"               CHAR(64) NOT NULL,
  "root"               CHAR(64) NOT NULL,
  "fromSeq"            BIGINT NOT NULL,
  "toSeq"              BIGINT NOT NULL,
  "tsUtc"              TIMESTAMPTZ(3) NOT NULL,
  "environment"        TEXT NOT NULL CHECK ("environment" IN ('production', 'staging', 'development', 'test')),
  "publicKey"          TEXT NOT NULL,
  "constitutionSha256" CHAR(64),
  "signature"          TEXT NOT NULL,
  "hash"               CHAR(64) NOT NULL UNIQUE
);

ALTER TABLE "PublicLogSeq" ADD CONSTRAINT "PublicLogSeq_blockN_fkey" FOREIGN KEY ("blockN") REFERENCES "PublicLogBlock"("n");

-- Insert-only, whoever connects: any UPDATE, DELETE or TRUNCATE statement raises, even one that matches no row.
CREATE FUNCTION "public_log_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'public log is append-only: % on % is not allowed', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END
$$;

CREATE TRIGGER "PublicLogEvent_append_only" BEFORE UPDATE OR DELETE ON "PublicLogEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogEvent_no_truncate" BEFORE TRUNCATE ON "PublicLogEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogSeq_append_only" BEFORE UPDATE OR DELETE ON "PublicLogSeq"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogSeq_no_truncate" BEFORE TRUNCATE ON "PublicLogSeq"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogBlock_append_only" BEFORE UPDATE OR DELETE ON "PublicLogBlock"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogBlock_no_truncate" BEFORE TRUNCATE ON "PublicLogBlock"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();

-- The app connects with the role that runs this migration. That role keeps SELECT and INSERT
-- and loses UPDATE, DELETE and TRUNCATE on the three tables; nobody else gets them either.
REVOKE UPDATE, DELETE, TRUNCATE ON "PublicLogEvent", "PublicLogSeq", "PublicLogBlock" FROM PUBLIC;
DO $$
BEGIN
  EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON "PublicLogEvent", "PublicLogSeq", "PublicLogBlock" FROM %I', current_user);
END
$$;

-- Working table (not the log): every version of a judge's ballot, with the salt that opens it.
-- Pacote nº 4 instr. 4 / ORDEM 11-12/12: each version logs only SHA-256(canonical ballot ‖ salt) and the
-- hash of the version it replaces; at close the last version of each judge is opened from here.
CREATE TABLE "BallotVersion" (
  "id"         BIGSERIAL PRIMARY KEY,
  "userId"     TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "themeId"    TEXT NOT NULL,
  "category"   "CategoryCode" NOT NULL,
  "sex"        "Sex" NOT NULL,
  "isoYear"    INTEGER NOT NULL,
  "isoWeek"    INTEGER NOT NULL,
  "action"     TEXT NOT NULL,
  "ballot"     TEXT NOT NULL,
  "salt"       TEXT NOT NULL,
  "commitment" CHAR(64) NOT NULL,
  "replaces"   CHAR(64),
  "createdAt"  TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);
CREATE INDEX "BallotVersion_round_idx" ON "BallotVersion"("userId", "themeId", "category", "sex", "isoYear", "isoWeek", "id");
CREATE INDEX "BallotVersion_week_idx" ON "BallotVersion"("isoYear", "isoWeek");
