import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { dropSchema, freshSchemaUrl } from "./public-log-schema";
import { poolRideTheme, surfer } from "./public-log-fixtures";

/**
 * Pacote nº 4 instr. 11, the full rehearsal, as an automated run on a throwaway database: a week of
 * submissions, votes, edits and Undo; the Monday result; a second Monday that decides a held wave
 * (addendum, result 1 never rewritten); seal, stamp, export; the one-file checker prints OK; tampering,
 * concurrency, the Friday 23:59 São Paulo boundary and a restore from an older copy fail or pass where they
 * should. The staging run with Bruno's staging key and Sepolia wallet needs the env vars (not created here).
 */
vi.mock("@/lib/entry-hold", async (original) => ({
  ...(await original<typeof import("@/lib/entry-hold")>()),
  loadHeldSubmissionIds: async () => new Set<string>(),
}));

const baseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(baseUrl);
const SCHEMA = `publog_rehearsal_${process.pid}`;
const CHECKER = path.resolve(__dirname, "../public/audit/gsr-verify.mjs");

function runChecker(dir: string, name: string, content: unknown): { status: number | null; out: string } {
  const target = path.join(dir, name);
  writeFileSync(target, typeof content === "string" ? content : JSON.stringify(content));
  const run = spawnSync(process.execPath, [CHECKER, target, "--env", "staging"], { cwd: dir, env: { PATH: process.env.PATH ?? "" } as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
  return { status: run.status, out: run.stdout };
}

describe.skipIf(!local)("rehearsal of a full week (Pacote nº 4 instr. 11)", () => {
  let db: PrismaClient;
  let dir: string;
  const previousQuorum = process.env.GSR_VERDICT_QUORUM;

  beforeAll(async () => {
    process.env.DATABASE_URL = await freshSchemaUrl(baseUrl, SCHEMA);
    db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
    // lib/db caches its client on globalThis across test files: start a fresh one on this schema.
    (globalThis as { prisma?: unknown }).prisma = undefined;
    dir = mkdtempSync(path.join(tmpdir(), "gsr-rehearsal-"));
    // Launch default is 3. This rehearsal holds a 5-judge wave, so it pins the override at 7.
    process.env.GSR_VERDICT_QUORUM = "7";
  }, 120_000);
  afterAll(async () => {
    if (previousQuorum == null) delete process.env.GSR_VERDICT_QUORUM;
    else process.env.GSR_VERDICT_QUORUM = previousQuorum;
    await db?.$disconnect();
    const { prisma } = await import("@/lib/db");
    await prisma.$disconnect();
    (globalThis as { prisma?: unknown }).prisma = undefined;
    process.env.DATABASE_URL = baseUrl;
    await dropSchema(baseUrl, SCHEMA);
    rmSync(dir, { recursive: true, force: true });
  });

  it("Friday 23:59 in São Paulo is Saturday 02:59 UTC and still the same entry week; one minute later is the next", async () => {
    const { submissionWeek } = await import("@/lib/iso-week");
    expect(submissionWeek(new Date("2047-02-02T02:59:00.000Z"))).toEqual({ isoYear: 2047, isoWeek: 5 });
    expect(submissionWeek(new Date("2047-02-02T03:00:00.000Z"))).toEqual({ isoYear: 2047, isoWeek: 6 });
  });

  it("week, Monday, addendum, seal, stamp, tamper, concurrency and restore", async () => {
    const { runMondayVerdict } = await import("@/lib/verdict");
    const { logBallotVersion } = await import("@/lib/public-log/ballot-events");
    const { appendEvent } = await import("@/lib/public-log/append");
    const { sealPending } = await import("@/lib/public-log/seal");
    const { signerFromKey } = await import("@/lib/public-log/keys");
    const { anchorLastBlock } = await import("@/lib/public-log/anchor");
    const { buildLogExport } = await import("@/lib/public-log/export");
    const { prisma } = await import("@/lib/db");
    const signer = signerFromKey(generateKeyPairSync("ed25519").privateKey); // staging key stand-in, in memory
    let nonce = 0;
    const wallet = {
      chainId: 11155111, address: "0x000000000000000000000000000000000000dEaD",
      sendSelf: async () => `0x${(++nonce).toString(16).padStart(64, "0")}` as `0x${string}`,
      balanceWei: async () => BigInt(0), stampCostWei: async () => BigInt(0),
    };

    // Submissions (Pool Ride · Men's Open only), each with its submission event in the same transaction.
    const { season, theme } = await poolRideTheme(db, 2047);
    const waves: Awaited<ReturnType<typeof db.entry.create>>[] = [];
    for (const [index, name] of ["ride-a", "ride-b", "ride-c"].entries()) {
      const owner = await surfer(db, "rehearsal", name);
      const entry = await prisma.$transaction(async (tx) => {
        const created = await tx.entry.create({
          data: {
            athleteId: owner.athlete!.id, themeId: theme.id, seasonId: season.id, environment: "POOL",
            videoUrl: `https://video.gsr.surf/rehearsal/${name}`, isoYear: 2047, isoWeek: 5, tollCents: 0, status: "SUBMITTED",
            category: "OPEN", sex: "M", createdAt: new Date(Date.UTC(2047, 0, 28 + index, 15)),
          },
        });
        await appendEvent(tx, "submission", {
          entry: created.id, round: { isoYear: 2047, isoWeek: 5 }, contest: { theme: theme.id, category: "OPEN", sex: "M" },
          submittedAtMs: created.createdAt.getTime(), originalSha256: `${index}`.repeat(64), clientSha256: null,
          displayedSha256: null, displayed: null, declarationVersion: null,
        });
        return created;
      });
      waves.push(entry);
    }

    // Votes from 9 judges, concurrently; ride-c gets only 6 judges (held for quorum). One edit, one Undo.
    const round = { isoYear: 2047, isoWeek: 5, themeId: theme.id, category: "OPEN", sex: "M" };
    const judges: Awaited<ReturnType<typeof surfer>>[] = [];
    for (let index = 0; index < 9; index += 1) judges.push(await surfer(db, "rehearsal", `judge${index}`));
    await Promise.all(
      judges.map(async (judge, index) => {
        const college = index % 3 === 0 ? "PUBLIC" : index % 3 === 1 ? "RANKED" : "LEGENDS";
        const mine = index < 6 ? waves : waves.slice(0, 2);
        for (const [at, wave] of mine.entries()) {
          await db.ballot.create({ data: { userId: judge.id, entryId: wave.id, college, isoYear: 2047, isoWeek: 5, status: "SEALED", hi: 3, place: at + 1, sealedAt: new Date("2047-01-30T12:00:00.000Z") } });
        }
        await prisma.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "vote" }));
      }),
    );
    await db.ballot.updateMany({ where: { userId: judges[1]!.id, entryId: waves[0]!.id }, data: { place: 2 } });
    await db.ballot.updateMany({ where: { userId: judges[1]!.id, entryId: waves[1]!.id }, data: { place: 1 } });
    await prisma.$transaction((tx) => logBallotVersion(tx, { userId: judges[1]!.id, round, action: "change" }));
    await db.ballot.updateMany({ where: { userId: judges[2]!.id, entryId: waves[2]!.id }, data: { status: "OPEN", place: null, sealedAt: null } });
    await prisma.$transaction((tx) => logBallotVersion(tx, { userId: judges[2]!.id, round, action: "retraction" }));

    // Monday 1: two waves placed, ride-c held (5 judges after the Undo). Seal and stamp.
    const monday1 = await runMondayVerdict(new Date("2047-02-04T15:00:00.000Z"));
    expect(monday1).toEqual({ placed: 2, held: 1 });
    await sealPending(prisma, { signer, environment: "staging", constitutionSha256: "e".repeat(64) });
    expect((await anchorLastBlock(prisma, wallet, "staging")).status).toBe("anchored");
    const copy = await buildLogExport(prisma, "staging"); // the "backup" taken after Monday 1
    expect(runChecker(dir, "monday1.json", copy).out.trim().split("\n").at(-1)).toBe("OK");

    // Monday 2: an addendum decides the held wave (here the quorum is lowered to 5 to stand in for a late
    // quorum); result 1 stays as it was and still recomputes.
    process.env.GSR_VERDICT_QUORUM = "5";
    const monday2 = await runMondayVerdict(new Date("2047-02-11T15:00:00.000Z"));
    process.env.GSR_VERDICT_QUORUM = "7";
    expect(monday2.placed).toBe(1);
    await sealPending(prisma, { signer, environment: "staging", constitutionSha256: null });
    expect((await anchorLastBlock(prisma, wallet, "staging")).status).toBe("anchored");
    const full = await buildLogExport(prisma, "staging");
    expect(full.events.filter((event) => event.tipo === "result")).toHaveLength(2);
    expect(full.events.filter((event) => event.tipo === "ballot_opening")).toHaveLength(9);
    const seqs = full.events.map((event) => event.seq);
    expect(seqs).toEqual(Array.from({ length: seqs.length }, (_, index) => index + 1)); // no gap, no repeat
    expect(runChecker(dir, "full.json", full).out.trim().split("\n").at(-1)).toBe("OK");

    // Tampering, each caught at its point.
    const result1 = full.events.find((event) => event.tipo === "result")!;
    const dropped = { ...full, events: full.events.filter((event) => event.seq !== result1.seq) };
    expect(runChecker(dir, "dropped.json", dropped).out).toContain(`event seq ${result1.seq}: event missing`);
    const commitment = full.events.find((event) => event.tipo === "ballot_commitment")!;
    const swapped = { ...full, events: full.events.map((event) => (event.seq === commitment.seq ? { ...event, tipo: "ballot_opening" } : event)) };
    expect(runChecker(dir, "swapped.json", swapped).status).toBe(1);

    // Restore from the Monday 1 copy while the chain already stamped Monday 2: the checker names the gap.
    const restored = { ...copy, anchors: full.anchors };
    const gap = runChecker(dir, "restored.json", restored);
    expect(gap.status).toBe(1);
    expect(gap.out).toContain("stamp names a block hash that is not in the chain");
  }, 180_000);
});
