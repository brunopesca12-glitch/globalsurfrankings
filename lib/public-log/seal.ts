import type { PrismaClient } from "@prisma/client";
import { prepareEvent } from "@/lib/public-log/append";
import {
  blockHash,
  merkleRootOf,
  rotationStatement,
  rotationTarget,
  signedBlockText,
  ZERO_HASH,
  type ChainBlock,
  type ChainEvent,
  type LogEnvironment,
} from "@/lib/public-log/chain";
import { orderedMerkleRoot } from "@/lib/public-log/merkle";
import type { Signer } from "@/lib/public-log/keys";

/**
 * Pacote nº 4, instr. 2: a scheduled task, outside the user's path, seals the new events into a block.
 * Nothing here runs inside a save or a confirm. One sealer at a time (transaction advisory lock), so
 * concurrent runs never repeat or skip a sequence number.
 */
export const SEAL_LOCK = "gsr-public-log-seal";
/** Suggested cadence for the scheduler (instr. 2: "a cada poucos minutos", 1 to 5 min). */
export const DEFAULT_SEAL_INTERVAL_MINUTES = 2;
export const DEFAULT_MAX_EVENTS_PER_BLOCK = 2_000;

export class SealRefused extends Error {}

/** Which log this deployment writes. Staging (Vercel preview) never writes the production chain. */
export function logEnvironment(env: NodeJS.ProcessEnv = process.env): LogEnvironment {
  if (env.VERCEL_ENV === "production") return "production";
  if (env.VERCEL_ENV === "preview") return "staging";
  if (env.NODE_ENV === "test" || env.VITEST) return "test";
  return "development";
}

export const CONSTITUTION_HASH_ENV = "GSR_LOG_CONSTITUTION_SHA256";

export function constitutionHashFromEnv(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env[CONSTITUTION_HASH_ENV]?.trim().toLowerCase() ?? "";
  return /^[0-9a-f]{64}$/.test(raw) ? raw : null;
}

type BlockRow = {
  n: number;
  prev: string;
  root: string;
  fromSeq: bigint;
  toSeq: bigint;
  tsUtc: Date;
  environment: string;
  publicKey: string;
  constitutionSha256: string | null;
  signature: string;
  hash: string;
};

export function chainBlockFromRow(row: BlockRow): ChainBlock {
  return {
    n: row.n,
    prev: row.prev,
    raiz: row.root,
    de: Number(row.fromSeq),
    ate: Number(row.toSeq),
    ts_utc: row.tsUtc.toISOString(),
    ambiente: row.environment as LogEnvironment,
    chave_publica: row.publicKey,
    ...(row.constitutionSha256 ? { constituicao: row.constitutionSha256 } : {}),
    assinatura: row.signature,
    hash: row.hash,
  };
}

type Db = Pick<PrismaClient, "$transaction" | "$queryRaw" | "$executeRaw">;
type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export type SealResult =
  | { sealed: false; reason: "nothing-new" }
  | { sealed: true; block: number; from: number; to: number; genesis: boolean };

async function lastBlock(tx: Tx): Promise<BlockRow | null> {
  const rows = await tx.$queryRaw<BlockRow[]>`SELECT * FROM "PublicLogBlock" ORDER BY "n" DESC LIMIT 1`;
  return rows[0] ?? null;
}

/** The key that must sign the next block: the last block's key, moved by a rotation event inside it. */
async function activeKey(tx: Tx, last: BlockRow): Promise<string> {
  const rotations = await tx.$queryRaw<{ seq: bigint; type: string; tsUtc: Date; content: string; contentHash: string }[]>`
    SELECT s."seq", e."type"::text AS "type", e."tsUtc", e."content", e."contentHash"
    FROM "PublicLogSeq" s JOIN "PublicLogEvent" e ON e."id" = s."eventId"
    WHERE s."blockN" = ${last.n} AND e."type" = 'key_rotation'::"PublicLogEventType"
    ORDER BY s."seq"`;
  let key = last.publicKey;
  for (const row of rotations) {
    key =
      rotationTarget(
        { seq: Number(row.seq), tipo: row.type, ts_utc: row.tsUtc.toISOString(), conteudo: row.content, hash: row.contentHash },
        key,
      ) ?? key;
  }
  return key;
}

async function insertBlock(tx: Tx, block: ChainBlock) {
  await tx.$executeRaw`INSERT INTO "PublicLogBlock"
    ("n", "prev", "root", "fromSeq", "toSeq", "tsUtc", "environment", "publicKey", "constitutionSha256", "signature", "hash")
    VALUES (${block.n}, ${block.prev}, ${block.raiz}, ${block.de}, ${block.ate}, ${new Date(block.ts_utc)},
            ${block.ambiente}, ${block.chave_publica}, ${block.constituicao ?? null}, ${block.assinatura}, ${block.hash})`;
}

function signBlock(signer: Signer, body: Omit<ChainBlock, "assinatura" | "hash">): ChainBlock {
  const assinatura = signer.sign(signedBlockText(body));
  const withSignature = { ...body, assinatura };
  return { ...withSignature, hash: blockHash(withSignature) };
}

/**
 * Seal at most one block of new events (or the genesis block on an empty log). Call repeatedly to drain.
 * Refuses, without writing, when the chain belongs to another environment or the key is not the current key.
 */
export async function sealNextBlock(
  db: Db,
  input: {
    signer: Signer;
    environment: LogEnvironment;
    constitutionSha256: string | null;
    maxEvents?: number;
    now?: () => Date;
  },
): Promise<SealResult> {
  const now = input.now ?? (() => new Date());
  const maxEvents = input.maxEvents ?? DEFAULT_MAX_EVENTS_PER_BLOCK;
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${SEAL_LOCK}))`;
      const last = await lastBlock(tx);
      if (!last) {
        if (!input.constitutionSha256) throw new SealRefused("the genesis block needs the hash of the Constitution in force");
        const genesis = signBlock(input.signer, {
          n: 0,
          prev: ZERO_HASH,
          raiz: orderedMerkleRoot([]),
          de: 0,
          ate: 0,
          ts_utc: new Date(Math.floor(now().getTime())).toISOString(),
          ambiente: input.environment,
          chave_publica: input.signer.publicKey,
          constituicao: input.constitutionSha256,
        });
        await insertBlock(tx, genesis);
        return { sealed: true, block: 0, from: 0, to: 0, genesis: true };
      }
      if (last.environment !== input.environment) {
        throw new SealRefused(`this log belongs to ${last.environment}; this deployment is ${input.environment}`);
      }
      const pending = await tx.$queryRaw<{ id: bigint; type: string; tsUtc: Date; content: string; contentHash: string }[]>`
        SELECT e."id", e."type"::text AS "type", e."tsUtc", e."content", e."contentHash"
        FROM "PublicLogEvent" e LEFT JOIN "PublicLogSeq" s ON s."eventId" = e."id"
        WHERE s."eventId" IS NULL
        ORDER BY e."id"
        LIMIT ${maxEvents}`;
      if (pending.length === 0) return { sealed: false, reason: "nothing-new" };
      const key = await activeKey(tx, last);
      if (key !== input.signer.publicKey) throw new SealRefused("the configured key is not the current key of this log");

      const from = Number(last.toSeq) + 1;
      const events: ChainEvent[] = pending.map((row, index) => ({
        seq: from + index,
        tipo: row.type,
        ts_utc: row.tsUtc.toISOString(),
        conteudo: row.content,
        hash: row.contentHash,
      }));
      const n = last.n + 1;
      const block = signBlock(input.signer, {
        n,
        prev: last.hash,
        raiz: merkleRootOf(events),
        de: from,
        ate: from + events.length - 1,
        ts_utc: now().toISOString(),
        ambiente: input.environment,
        chave_publica: input.signer.publicKey,
      });
      await insertBlock(tx, block);
      const seqs = events.map((event) => BigInt(event.seq));
      const ids = pending.map((row) => row.id);
      await tx.$executeRaw`INSERT INTO "PublicLogSeq" ("seq", "eventId", "blockN")
        SELECT s, e, ${n} FROM unnest(${seqs}::bigint[], ${ids}::bigint[]) AS x(s, e)`;
      return { sealed: true, block: n, from: block.de, to: block.ate, genesis: false };
    },
    { timeout: 60_000 },
  );
}

/** Seal until nothing is pending (bounded). Returns the blocks written. */
export async function sealPending(
  db: Db,
  input: Parameters<typeof sealNextBlock>[1] & { maxBlocks?: number },
): Promise<SealResult[]> {
  const results: SealResult[] = [];
  for (let i = 0; i < (input.maxBlocks ?? 20); i += 1) {
    const result = await sealNextBlock(db, input);
    if (!result.sealed) break;
    results.push(result);
  }
  return results;
}

/**
 * Instr. 8: a key rotation is an event signed by the old key, sealed by the old key.
 * Every block after it must be signed by the new key.
 */
export async function rotateKey(
  db: Db,
  input: { oldSigner: Signer; newPublicKey: string; environment: LogEnvironment },
): Promise<SealResult[]> {
  const statement = rotationStatement(input.oldSigner.publicKey, input.newPublicKey);
  const event = prepareEvent("key_rotation", {
    oldPublicKey: input.oldSigner.publicKey,
    newPublicKey: input.newPublicKey,
    signatureByOldKey: input.oldSigner.sign(statement),
  });
  await db.$executeRaw`INSERT INTO "PublicLogEvent" ("type", "content", "contentHash") VALUES (${event.type}::"PublicLogEventType", ${event.content}, ${event.contentHash})`;
  return sealPending(db, { signer: input.oldSigner, environment: input.environment, constitutionSha256: null });
}

/** Every block and every numbered event, for the verifier. */
export async function loadChain(db: Pick<PrismaClient, "$queryRaw">): Promise<{ blocks: ChainBlock[]; events: ChainEvent[] }> {
  const blockRows = await db.$queryRaw<BlockRow[]>`SELECT * FROM "PublicLogBlock" ORDER BY "n"`;
  const eventRows = await db.$queryRaw<{ seq: bigint; type: string; tsUtc: Date; content: string; contentHash: string }[]>`
    SELECT s."seq", e."type"::text AS "type", e."tsUtc", e."content", e."contentHash"
    FROM "PublicLogSeq" s JOIN "PublicLogEvent" e ON e."id" = s."eventId" ORDER BY s."seq"`;
  return {
    blocks: blockRows.map(chainBlockFromRow),
    events: eventRows.map((row) => ({
      seq: Number(row.seq),
      tipo: row.type,
      ts_utc: row.tsUtc.toISOString(),
      conteudo: row.content,
      hash: row.contentHash,
    })),
  };
}
