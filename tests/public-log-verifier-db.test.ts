import { execFileSync, spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { dropSchema, freshSchemaUrl } from "./public-log-schema";
import { poolRideTheme, surfer } from "./public-log-fixtures";

// Season 1 duty is operator-attested (Pacote nº 4 lines 32-33); fixed here.
vi.mock("@/lib/entry-hold", async (original) => ({
  ...(await original<typeof import("@/lib/entry-hold")>()),
  loadHeldSubmissionIds: async () => new Set<string>(),
}));

const baseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(baseUrl);
const SCHEMA = `publog_verify_${process.pid}`;
const root = path.resolve(__dirname, "..");
const CHECKER = path.join(root, "public/audit/gsr-verify.mjs");

describe.skipIf(!local)("one command checks a test week and prints OK; one changed byte fails at that point (instr. 7 and 11)", () => {
  let db: PrismaClient;
  let dir: string;
  let file: Record<string, unknown> & { events: { seq: number; tipo: string; conteudo: string }[]; blocks: { n: number; assinatura: string }[] };

  beforeAll(async () => {
    process.env.DATABASE_URL = await freshSchemaUrl(baseUrl, SCHEMA);
    db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
    // lib/db caches its client on globalThis across test files: start a fresh one on this schema.
    (globalThis as { prisma?: unknown }).prisma = undefined;
    dir = mkdtempSync(path.join(tmpdir(), "gsr-verify-"));
  }, 120_000);
  afterAll(async () => {
    await db?.$disconnect();
    const { prisma } = await import("@/lib/db");
    await prisma.$disconnect();
    (globalThis as { prisma?: unknown }).prisma = undefined;
    process.env.DATABASE_URL = baseUrl;
    await dropSchema(baseUrl, SCHEMA);
    rmSync(dir, { recursive: true, force: true });
  });

  it("simulated week → Monday result → seal → stamp → export → checker OK", async () => {
    const { runMondayVerdict } = await import("@/lib/verdict");
    const { logBallotVersion } = await import("@/lib/public-log/ballot-events");
    const { sealPending } = await import("@/lib/public-log/seal");
    const { signerFromKey } = await import("@/lib/public-log/keys");
    const { anchorLastBlock } = await import("@/lib/public-log/anchor");
    const { buildLogExport } = await import("@/lib/public-log/export");
    const { prisma } = await import("@/lib/db");

    const { season, theme } = await poolRideTheme(db, 2046);
    const entries = [];
    for (const name of ["w1", "w2"]) {
      const owner = await surfer(db, "verify", name);
      entries.push(
        await db.entry.create({
          data: {
            athleteId: owner.athlete!.id, themeId: theme.id, seasonId: season.id, environment: "POOL",
            videoUrl: `https://video.gsr.surf/verify/${name}`, isoYear: 2046, isoWeek: 5, tollCents: 0, status: "SUBMITTED",
            category: "OPEN", sex: "M", createdAt: new Date(`2046-01-${30 + entries.length}T12:00:00.000Z`),
          },
        }),
      );
    }
    const round = { isoYear: 2046, isoWeek: 5, themeId: theme.id, category: "OPEN", sex: "M" };
    for (let index = 0; index < 8; index += 1) {
      const judge = await surfer(db, "verify", `judge${index}`);
      const college = index % 2 === 0 ? "PUBLIC" : "RANKED";
      // Judge 0 first places the waves the other way round, then reorders (a change; only the last version opens).
      const first = index === 0 ? [2, 1] : [1, 2];
      for (const [at, entry] of entries.entries()) {
        await db.ballot.create({ data: { userId: judge.id, entryId: entry.id, college, isoYear: 2046, isoWeek: 5, status: "SEALED", hi: 2, place: first[at]!, sealedAt: new Date("2046-01-30T12:00:00.000Z") } });
      }
      // Judge 7 sealed "before the log": no version during the week, one is written at close.
      if (index === 7) continue;
      await prisma.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "vote" }));
      if (index === 0) {
        await db.ballot.updateMany({ where: { userId: judge.id, entryId: entries[0]!.id }, data: { place: 1 } });
        await db.ballot.updateMany({ where: { userId: judge.id, entryId: entries[1]!.id }, data: { place: 2 } });
        await prisma.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "change" }));
      }
    }

    const result = await runMondayVerdict(new Date("2046-02-05T15:00:00.000Z"));
    expect(result.placed).toBe(2);

    const signer = signerFromKey(generateKeyPairSync("ed25519").privateKey);
    await sealPending(prisma, { signer, environment: "staging", constitutionSha256: "d".repeat(64) });
    const stamp = await anchorLastBlock(prisma, {
      chainId: 11155111, address: "0x000000000000000000000000000000000000dEaD",
      sendSelf: async () => `0x${"e".repeat(64)}`, balanceWei: async () => BigInt(0), stampCostWei: async () => BigInt(0),
    }, "staging");
    expect(stamp.status).toBe("anchored");

    file = (await buildLogExport(prisma, "staging")) as unknown as typeof file;
    const openings = file.events.filter((event) => event.tipo === "ballot_opening").map((event) => JSON.parse(event.conteudo));
    expect(openings).toHaveLength(8);
    expect(openings.every((opening) => /^verify-judge\d$/.test(opening.judge))).toBe(true);
    writeFileSync(path.join(dir, "gsr-log.json"), JSON.stringify(file));

    // A clean process: no repository, no env, only node and the two files.
    const run = spawnSync(process.execPath, [CHECKER, path.join(dir, "gsr-log.json"), "--env", "staging"], { cwd: dir, env: { PATH: process.env.PATH ?? "" } as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
    expect(run.stdout.trim().split("\n").at(-1)).toBe("OK");
    expect(run.status).toBe(0);
  }, 120_000);

  function check(mutated: string): { status: number | null; out: string } {
    const target = path.join(dir, "tampered.json");
    writeFileSync(target, mutated);
    const run = spawnSync(process.execPath, [CHECKER, target, "--env", "staging"], { cwd: dir, env: { PATH: process.env.PATH ?? "" } as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
    return { status: run.status, out: run.stdout };
  }

  it("a single changed byte in an opened ballot, a signature or the file itself fails and names the place", () => {
    const text = JSON.stringify(file);
    const opening = file.events.find((event) => event.tipo === "ballot_opening")!;
    // The ballot is JSON text inside the event, so its quotes are escaped there.
    const flipped = opening.conteudo.replace('\\"place\\":1', '\\"place\\":2');
    expect(flipped).not.toBe(opening.conteudo);
    const one = check(text.replace(JSON.stringify(opening.conteudo), JSON.stringify(flipped)));
    expect(one.status).toBe(1);
    expect(one.out).toContain(`event seq ${opening.seq}: content does not match its hash`);

    const block = file.blocks.at(-1)!;
    const last = block.assinatura.at(-2) === "A" ? "B" : "A";
    const sig = block.assinatura.slice(0, -2) + last + block.assinatura.slice(-1);
    const two = check(text.replace(block.assinatura, sig));
    expect(two.status).toBe(1);
    expect(two.out).toMatch(new RegExp(`block ${block.n}: `));

    const three = check(text.slice(0, 10) + "#" + text.slice(11));
    expect(three.status).toBe(1);
    expect(three.out).toContain("file: not valid JSON");
  });

  it("reads each stamp back from the chain through a node (here a stand-in reader)", async () => {
    const { checkLog } = await import("../scripts/public-log-verify");
    const { anchorData } = await import("@/lib/public-log/anchor-data");
    const typed = file as unknown as Parameters<typeof checkLog>[0];
    const anchor = typed.anchors[0]!;
    expect((await checkLog(typed, { readTx: async () => ({ input: anchorData(anchor.blockN, anchor.blockHash) }) })).ok).toBe(true);
    const wrong = await checkLog(typed, { readTx: async () => ({ input: anchorData(anchor.blockN, "0".repeat(64)) }) });
    expect(wrong).toMatchObject({ ok: false, where: `stamp ${anchor.txHash}`, reason: "transaction data is not this block's stamp" });
  });

  it("the published single file is the build of the source in this commit", async () => {
    const { buildVerifier } = await import("../scripts/build-public-log-verifier.mjs");
    const built = buildVerifier(path.join(dir, "fresh.mjs"), false).outputFiles?.[0]?.text;
    expect(built).toBe(readFileSync(CHECKER, "utf8"));
    void execFileSync;
  });
});
