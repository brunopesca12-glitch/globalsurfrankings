import { createHash, generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { appendEvent } from "@/lib/public-log/append";
import { blockHash, signedBlockText, verifyChain, type ChainBlock, type ChainEvent } from "@/lib/public-log/chain";
import { signerFromKey, type Signer } from "@/lib/public-log/keys";
import { loadChain, rotateKey, SealRefused, sealNextBlock, sealPending } from "@/lib/public-log/seal";
import { isolatedLogSchema } from "./public-log-schema";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const CONSTITUTION = "c".repeat(64);

function throwawaySigner(): Signer {
  return signerFromKey(generateKeyPairSync("ed25519").privateKey);
}

describe.skipIf(!local)("sealed, signed chain (Pacote nº 4 instr. 2 and 8, PRONTO QUANDO)", () => {
  let prisma: PrismaClient;
  let drop: () => Promise<void>;
  let chain: { blocks: ChainBlock[]; events: ChainEvent[] };
  const signer = throwawaySigner();

  beforeAll(async () => {
    ({ prisma, drop } = await isolatedLogSchema(databaseUrl, `publog_chain_${process.pid}`));
  });
  afterAll(async () => drop?.());

  it("genesis records the Constitution hash, the public key, the environment and the time", async () => {
    await expect(sealNextBlock(prisma, { signer, environment: "test", constitutionSha256: null })).rejects.toThrow(SealRefused);
    const genesis = await sealNextBlock(prisma, { signer, environment: "test", constitutionSha256: CONSTITUTION });
    expect(genesis).toMatchObject({ sealed: true, block: 0, genesis: true });
    const { blocks } = await loadChain(prisma);
    expect(blocks[0]).toMatchObject({ n: 0, de: 0, ate: 0, constituicao: CONSTITUTION, chave_publica: signer.publicKey, ambiente: "test" });
  });

  it("50 simultaneous votes, sealed by two sealers at once: no gap and no repeated sequence number", async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, index) =>
        prisma.$transaction(async (tx) => appendEvent(tx, "ballot_commitment", { action: "vote", round: { w: 1 }, commitment: `${index}`.padStart(64, "0") })),
      ),
    );
    const results = await Promise.all([
      sealPending(prisma, { signer, environment: "test", constitutionSha256: null, maxEvents: 7 }),
      sealPending(prisma, { signer, environment: "test", constitutionSha256: null, maxEvents: 7 }),
    ]);
    expect(results.flat().length).toBeGreaterThan(1);
    chain = await loadChain(prisma);
    expect(chain.events.map((event) => event.seq)).toEqual(Array.from({ length: 50 }, (_, index) => index + 1));
    const commitments = chain.events.map((event) => JSON.parse(event.conteudo).commitment);
    expect(new Set(commitments).size).toBe(50);
    expect(verifyChain(chain.blocks, chain.events, { expectedEnvironment: "test", expectedGenesisKey: signer.publicKey })).toMatchObject({
      ok: true,
      events: 50,
    });
  });

  it("altering or deleting any event or block breaks verification exactly at that point", () => {
    const { blocks, events } = chain;
    const target = events[20]!;

    const altered = events.map((event) => (event.seq === target.seq ? { ...event, conteudo: event.conteudo.replace('"vote"', '"change"') } : event));
    expect(verifyChain(blocks, altered)).toEqual({ ok: false, failure: { kind: "event", seq: target.seq, reason: "content does not match its hash" } });

    const rehashed = altered.map((event) =>
      event.seq === target.seq ? { ...event, hash: createHash("sha256").update(event.conteudo).digest("hex") } : event,
    );
    const owning = blocks.find((block) => block.n > 0 && block.de <= target.seq && target.seq <= block.ate)!;
    expect(verifyChain(blocks, rehashed)).toEqual({ ok: false, failure: { kind: "block", n: owning.n, reason: "Merkle root does not match the events" } });

    const deleted = events.filter((event) => event.seq !== target.seq);
    expect(verifyChain(blocks, deleted)).toEqual({ ok: false, failure: { kind: "event", seq: target.seq, reason: "event missing" } });

    const retyped = events.map((event) => (event.seq === target.seq ? { ...event, tipo: "result" } : event));
    expect(verifyChain(blocks, retyped)).toMatchObject({ ok: false, failure: { kind: "block", n: owning.n } });

    const second = blocks[2]!;
    const forgedBlock = blocks.map((block) => (block.n === second.n ? { ...block, raiz: "f".repeat(64) } : block));
    expect(verifyChain(forgedBlock, events)).toEqual({ ok: false, failure: { kind: "block", n: second.n, reason: "signature does not verify" } });

    const resigned = blocks.map((block) => {
      if (block.n !== second.n) return block;
      const other = throwawaySigner();
      const body = { ...block, chave_publica: other.publicKey };
      const assinatura = other.sign(signedBlockText(body));
      return { ...body, assinatura, hash: blockHash({ ...body, assinatura }) };
    });
    expect(verifyChain(resigned, events)).toEqual({ ok: false, failure: { kind: "block", n: second.n, reason: "signed by a key that is not the current key" } });

    const withoutBlock = blocks.filter((block) => block.n !== second.n);
    expect(verifyChain(withoutBlock, events)).toEqual({ ok: false, failure: { kind: "block", n: second.n, reason: "block missing" } });

    const withoutLast = blocks.slice(0, -1);
    const lastFrom = blocks.at(-1)!.de;
    expect(verifyChain(withoutLast, events)).toEqual({ ok: false, failure: { kind: "event", seq: lastFrom, reason: "numbered event outside every block" } });

    const repeated = [...events, { ...events[3]! }];
    expect(verifyChain(blocks, repeated)).toEqual({ ok: false, failure: { kind: "event", seq: events[3]!.seq, reason: "sequence number repeated" } });
  });

  it("refuses to seal with another environment or a key that is not the chain's current key", async () => {
    await prisma.$transaction(async (tx) => appendEvent(tx, "stack_admission", { entry: "x" }));
    await expect(sealNextBlock(prisma, { signer, environment: "production", constitutionSha256: null })).rejects.toThrow(/belongs to test/);
    await expect(sealNextBlock(prisma, { signer: throwawaySigner(), environment: "test", constitutionSha256: null })).rejects.toThrow(/not the current key/);
    const chainNow = await loadChain(prisma);
    expect(verifyChain(chainNow.blocks, chainNow.events, { expectedEnvironment: "production" })).toMatchObject({
      ok: false,
      failure: { kind: "block", n: 0, reason: "genesis belongs to another environment" },
    });
  });

  it("key rotation: an event signed by the old key; later blocks by the new key pass the verifier", async () => {
    const next = throwawaySigner();
    await rotateKey(prisma, { oldSigner: signer, newPublicKey: next.publicKey, environment: "test" });
    await expect(sealNextBlock(prisma, { signer, environment: "test", constitutionSha256: null })).resolves.toMatchObject({ sealed: false });
    await prisma.$transaction(async (tx) => appendEvent(tx, "stack_admission", { entry: "after-rotation" }));
    await expect(sealNextBlock(prisma, { signer, environment: "test", constitutionSha256: null })).rejects.toThrow(/not the current key/);
    await expect(sealNextBlock(prisma, { signer: next, environment: "test", constitutionSha256: null })).resolves.toMatchObject({ sealed: true });
    const rotated = await loadChain(prisma);
    expect(verifyChain(rotated.blocks, rotated.events, { expectedGenesisKey: signer.publicKey })).toMatchObject({ ok: true, publicKey: next.publicKey });
    const forgedRotation = rotated.events.map((event) =>
      event.tipo === "key_rotation" ? { ...event, conteudo: event.conteudo.replace(/"signatureByOldKey":"[^"]+"/, '"signatureByOldKey":"AAAA"') } : event,
    );
    expect(verifyChain(rotated.blocks, forgedRotation)).toMatchObject({ ok: false });
  });
});
