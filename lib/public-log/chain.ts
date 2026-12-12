import { canonicalize } from "@/lib/public-log/jcs";
import { sha256HexOf } from "@/lib/public-log/hash";
import { orderedMerkleRoot } from "@/lib/public-log/merkle";
import { verifySignature } from "@/lib/public-log/keys";

/**
 * Formats of Pacote nº 4, Apêndice A (lines 177-180), member names as written there.
 * Evento: { seq, tipo, ts_utc, conteudo, hash }, hash = SHA-256 of the canonical conteudo.
 * Bloco:  { n, prev, raiz, de, ate, ts_utc, assinatura }. The genesis block also carries the hash of the
 * Constitution in force, the public key and the time (instr. 2, lines 77-78). Every block also names
 * its environment and the public key that signed it, so a staging block can never verify as production.
 */
export const ZERO_HASH = "0".repeat(64);

export type LogEnvironment = "production" | "staging" | "development" | "test";

export type ChainEvent = {
  seq: number;
  tipo: string;
  /** ISO 8601 UTC with milliseconds. */
  ts_utc: string;
  /** The stored RFC 8785 text. */
  conteudo: string;
  hash: string;
};

export type ChainBlock = {
  n: number;
  prev: string;
  raiz: string;
  de: number;
  ate: number;
  ts_utc: string;
  ambiente: LogEnvironment;
  chave_publica: string;
  constituicao?: string;
  assinatura: string;
  /** Stored hash of the block (recomputed by the verifier). */
  hash: string;
};

/** The Merkle leaf of one event: its canonical record without the full content (the hash covers it). */
export function eventRecord(event: Pick<ChainEvent, "seq" | "tipo" | "ts_utc" | "hash">): string {
  return canonicalize({ seq: event.seq, tipo: event.tipo, ts_utc: event.ts_utc, hash: event.hash }, { integersOnly: true });
}

/** What the signature covers. */
export function signedBlockText(block: Omit<ChainBlock, "assinatura" | "hash">): string {
  const body: Record<string, unknown> = {
    n: block.n,
    prev: block.prev,
    raiz: block.raiz,
    de: block.de,
    ate: block.ate,
    ts_utc: block.ts_utc,
    ambiente: block.ambiente,
    chave_publica: block.chave_publica,
  };
  if (block.constituicao != null) body.constituicao = block.constituicao;
  return canonicalize(body, { integersOnly: true });
}

/** The hash a later block points at: SHA-256 of the canonical block including its signature. */
export function blockHash(block: Omit<ChainBlock, "hash">): string {
  const signed = JSON.parse(signedBlockText(block)) as Record<string, unknown>;
  return sha256HexOf(canonicalize({ ...signed, assinatura: block.assinatura }, { integersOnly: true }));
}

export function merkleRootOf(events: readonly ChainEvent[]): string {
  return orderedMerkleRoot(events.map(eventRecord));
}

export type VerifyFailure =
  | { kind: "event"; seq: number; reason: string }
  | { kind: "block"; n: number; reason: string };

export type VerifyResult =
  | { ok: true; blocks: number; events: number; lastHash: string | null; publicKey: string | null }
  | { ok: false; failure: VerifyFailure };

/** A key_rotation event (instr. 8) moves the signing key for every later block. */
export function rotationTarget(event: ChainEvent, currentKey: string): string | null {
  if (event.tipo !== "key_rotation") return null;
  let content: { oldPublicKey?: unknown; newPublicKey?: unknown; signatureByOldKey?: unknown };
  try {
    content = JSON.parse(event.conteudo);
  } catch {
    return null;
  }
  if (content.oldPublicKey !== currentKey || typeof content.newPublicKey !== "string" || typeof content.signatureByOldKey !== "string") {
    return null;
  }
  const statement = rotationStatement(currentKey, content.newPublicKey);
  return verifySignature(currentKey, statement, content.signatureByOldKey) ? content.newPublicKey : null;
}

export function rotationStatement(oldPublicKey: string, newPublicKey: string): string {
  return canonicalize({ acao: "key_rotation", de: oldPublicKey, para: newPublicKey });
}

/**
 * Rebuild the chain from the rows and stop at the first point that does not hold.
 * `expectedEnvironment`, when given, must match the genesis block.
 */
export function verifyChain(
  blocks: readonly ChainBlock[],
  events: readonly ChainEvent[],
  options: { expectedEnvironment?: LogEnvironment; expectedGenesisKey?: string } = {},
): VerifyResult {
  const sortedBlocks = [...blocks].sort((a, b) => a.n - b.n);
  const bySeq = new Map<number, ChainEvent>();
  for (const event of events) {
    if (bySeq.has(event.seq)) return { ok: false, failure: { kind: "event", seq: event.seq, reason: "sequence number repeated" } };
    bySeq.set(event.seq, event);
  }
  let prevHash = ZERO_HASH;
  let prevAte = 0;
  let key: string | null = null;
  let environment: LogEnvironment | null = null;
  for (let index = 0; index < sortedBlocks.length; index += 1) {
    const block = sortedBlocks[index]!;
    if (block.n !== index) return { ok: false, failure: { kind: "block", n: index, reason: "block missing" } };
    if (index === 0) {
      if (block.prev !== ZERO_HASH || block.de !== 0 || block.ate !== 0 || !block.constituicao) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "not a genesis block" } };
      }
      if (options.expectedEnvironment && block.ambiente !== options.expectedEnvironment) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "genesis belongs to another environment" } };
      }
      if (options.expectedGenesisKey && block.chave_publica !== options.expectedGenesisKey) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "genesis signed by another key" } };
      }
      key = block.chave_publica;
      environment = block.ambiente;
    } else {
      if (block.ambiente !== environment) return { ok: false, failure: { kind: "block", n: block.n, reason: "environment changed" } };
      if (block.de !== prevAte + 1 || block.ate < block.de) {
        return { ok: false, failure: { kind: "block", n: block.n, reason: "sequence range does not follow" } };
      }
    }
    if (block.prev !== prevHash) return { ok: false, failure: { kind: "block", n: block.n, reason: "previous hash does not match" } };
    if (block.chave_publica !== key) return { ok: false, failure: { kind: "block", n: block.n, reason: "signed by a key that is not the current key" } };
    if (!verifySignature(block.chave_publica, signedBlockText(block), block.assinatura)) {
      return { ok: false, failure: { kind: "block", n: block.n, reason: "signature does not verify" } };
    }
    const recomputed = blockHash(block);
    if (recomputed !== block.hash) return { ok: false, failure: { kind: "block", n: block.n, reason: "stored block hash does not match" } };

    const inBlock: ChainEvent[] = [];
    if (index > 0) {
      for (let seq = block.de; seq <= block.ate; seq += 1) {
        const event = bySeq.get(seq);
        if (!event) return { ok: false, failure: { kind: "event", seq, reason: "event missing" } };
        let canonical: string;
        try {
          canonical = canonicalize(JSON.parse(event.conteudo), { integersOnly: true });
        } catch {
          return { ok: false, failure: { kind: "event", seq, reason: "content is not canonical JSON" } };
        }
        if (canonical !== event.conteudo || sha256HexOf(event.conteudo) !== event.hash) {
          return { ok: false, failure: { kind: "event", seq, reason: "content does not match its hash" } };
        }
        inBlock.push(event);
      }
    }
    if (merkleRootOf(inBlock) !== block.raiz) {
      return { ok: false, failure: { kind: "block", n: block.n, reason: "Merkle root does not match the events" } };
    }
    let nextKey: string = key!;
    for (const event of inBlock) nextKey = rotationTarget(event, nextKey) ?? nextKey;
    key = nextKey;
    prevHash = recomputed;
    prevAte = index === 0 ? 0 : block.ate;
  }
  for (const seq of bySeq.keys()) {
    if (seq > prevAte) return { ok: false, failure: { kind: "event", seq, reason: "numbered event outside every block" } };
  }
  return { ok: true, blocks: sortedBlocks.length, events: prevAte, lastHash: sortedBlocks.length ? prevHash : null, publicKey: key };
}
