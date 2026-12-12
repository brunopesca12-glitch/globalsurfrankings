-- Pacote nº 4 instr. 6 (ORDEM 12/12 nº 1): one public-chain stamp a week, Monday with the result.
-- Insert-only like the log itself. The stamp is not an event: Art. 50 has no event type for it (gap for Kai).
CREATE TABLE "PublicLogAnchor" (
    "id" BIGSERIAL NOT NULL,
    "blockN" INTEGER NOT NULL,
    "blockHash" CHAR(64) NOT NULL,
    "environment" TEXT NOT NULL,
    "chainId" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "txHash" CHAR(66) NOT NULL,
    "data" TEXT NOT NULL,
    "sentAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PublicLogAnchor_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PublicLogAnchor_block_fkey" FOREIGN KEY ("blockN") REFERENCES "PublicLogBlock"("n") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "PublicLogAnchor_environment_check" CHECK ("environment" IN ('production', 'staging', 'development', 'test')),
    CONSTRAINT "PublicLogAnchor_tx_check" CHECK ("txHash" ~ '^0x[0-9a-f]{64}$')
);
CREATE UNIQUE INDEX "PublicLogAnchor_txHash_key" ON "PublicLogAnchor"("txHash");
CREATE INDEX "PublicLogAnchor_blockN_idx" ON "PublicLogAnchor"("blockN");

CREATE TRIGGER "PublicLogAnchor_append_only" BEFORE UPDATE OR DELETE ON "PublicLogAnchor"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
CREATE TRIGGER "PublicLogAnchor_no_truncate" BEFORE TRUNCATE ON "PublicLogAnchor"
  FOR EACH STATEMENT EXECUTE FUNCTION "public_log_append_only"();
REVOKE UPDATE, DELETE, TRUNCATE ON "PublicLogAnchor" FROM PUBLIC;
DO $$
BEGIN
  EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON "PublicLogAnchor" FROM %I', current_user);
END $$;

-- Instr. 9: each alert is sent once. The key names the failure (e.g. "anchor_failed:2045-W06").
CREATE TABLE "PublicLogAlert" (
    "id" BIGSERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "sent" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PublicLogAlert_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PublicLogAlert_kind_check" CHECK ("kind" IN ('anchor_failed', 'seal_late', 'check_diverged', 'balance_low'))
);
CREATE UNIQUE INDEX "PublicLogAlert_key_key" ON "PublicLogAlert"("key");
