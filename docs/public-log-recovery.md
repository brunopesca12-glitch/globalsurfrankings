# Public log: keys and recovery (RASCUNHO)

Pacote nº 4, instr. 8. One page for the founder. No bot holds, reads or prints either key.

## What exists

- **Log signing key** (Ed25519, PKCS#8). Env var `GSR_LOG_SIGNING_KEY`, one value per environment
  (Preview = staging, Production = production). Never the same value in two environments.
- **Constitution hash** for the first block. Env var `GSR_LOG_CONSTITUTION_SHA256` (64 hex characters,
  SHA-256 of the Constitution text in force). Not secret.
- **Anchor wallet key** (instr. 6). Separate from the signing key. Names listed with Phase 2.

Both keys live only in the Vercel encrypted environment and in the founder's offline copy. They are never
in the repository (tests/public-log-keys.test.ts fails the build if a private key is committed) and never
in application logs (the log code has no console output; errors name the variable, never the value).

## Make a key (founder's machine, offline)

    openssl genpkey -algorithm ed25519 -out gsr-log-signing.pem

Keep two offline copies. Paste the file content into the Vercel env var for one environment only.

## If the signing key is lost

The chain stays readable and every past block still checks against the public key written in it. Sealing
stops (the Monday cron reports `refused`). Nobody can sign as the old key, so the chain cannot continue
under it. How the log continues after a lost key is not written in the package (gap for Kai); rows are
never edited.

## If the signing key leaked, or on a planned change

1. Generate the new key as above.
2. Run the rotation with both keys present only on the founder's machine: `rotateKey` in
   `lib/public-log/seal.ts` writes a `key_rotation` event signed by the OLD key over the new public key,
   then seals it with the old key. Every later block must be signed by the new key; the chain check refuses
   any other (tests/public-log-chain-db.test.ts, "rotation").
3. Replace `GSR_LOG_SIGNING_KEY` in that environment with the new key. Destroy the old copies.

## Never

- Never edit or delete a row of `PublicLogEvent`, `PublicLogSeq` or `PublicLogBlock`; the database refuses
  it (statement triggers and revoked UPDATE/DELETE/TRUNCATE).
- Never point staging at the production key or database: the sealer refuses a block for another
  environment or another key.
