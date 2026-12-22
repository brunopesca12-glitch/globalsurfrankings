import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { checkOpenings, replayRun, type LogRow } from "@/lib/public-log/from-log";
import { commitmentOf } from "@/lib/public-log/ballot-events";
import { contestKeyOf } from "@/lib/public-log/aggregation";
import { judgePublicName, minorJudgeCode } from "@/lib/public-log/judge-name";
import { receiptHmacSecret } from "@/lib/receipt";
import { judgeWithoutProfile, poolRideTheme, surfer } from "./public-log-fixtures";

// The weekly duty (Art. 17) is operator-attested in Season 1 (Pacote nº 4 lines 32-33). Here it is fixed,
// so the test is about the aggregation alone.
const dutyHeld = new Set<string>();
vi.mock("@/lib/entry-hold", async (original) => ({
  ...(await original<typeof import("@/lib/entry-hold")>()),
  loadHeldSubmissionIds: async () => new Set(dutyHeld),
}));

const { runMondayVerdict } = await import("@/lib/verdict");

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `verdict-log-${Date.now()}`;

describe.skipIf(!local)("the Monday result comes out of the log (Pacote nº 4 instr. 5, PRONTO QUANDO)", () => {
  const previousQuorum = process.env.GSR_VERDICT_QUORUM;
  beforeAll(() => {
    // Launch default is 3. This fixture holds a 5-judge wave, so it pins the override at 7.
    process.env.GSR_VERDICT_QUORUM = "7";
  });
  afterAll(async () => {
    if (previousQuorum != null) process.env.GSR_VERDICT_QUORUM = previousQuorum;
    if (!prisma) return;
    await prisma.placement.deleteMany({ where: { athlete: { user: { email: { startsWith: prefix } } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("publishes the same board the code published before, and the log alone recomputes it byte for byte", async () => {
    const db = prisma!;
    const { season, theme } = await poolRideTheme(db, 2044);
    const names = new Map<string, string>();
    async function wave(name: string, isoWeek: number, createdAt: string, status: "SUBMITTED" | "PLACED" = "SUBMITTED") {
      const owner = await surfer(db, prefix, name);
      const entry = await db.entry.create({
        data: {
          athleteId: owner.athlete!.id,
          themeId: theme.id,
          seasonId: season.id,
          environment: "POOL",
          videoUrl: `https://video.gsr.surf/${prefix}/${name}`,
          isoYear: 2044,
          isoWeek,
          tollCents: 0,
          status,
          category: "OPEN",
          sex: "M",
          createdAt: new Date(createdAt),
        },
      });
      names.set(entry.id, name);
      return { entry, owner };
    }
    // Board before the run, with a hole at place 3 (a row erased with an account).
    const board = await db.board.upsert({
      where: { themeId_category_sex: { themeId: theme.id, category: "OPEN", sex: "M" } },
      create: { themeId: theme.id, category: "OPEN", sex: "M" },
      update: {},
    });
    for (const [name, place] of [["p1", 1], ["p2", 2], ["p4", 4]] as const) {
      const { entry, owner } = await wave(name, 3, "2044-01-20T12:00:00.000Z", "PLACED");
      await db.placement.create({ data: { boardId: board.id, entryId: entry.id, athleteId: owner.athlete!.id, place } });
    }
    const e1 = await wave("e1", 5, "2044-02-01T10:00:00.000Z");
    const e2 = await wave("e2", 5, "2044-02-01T11:00:00.000Z");
    const e3 = await wave("e3", 5, "2044-02-01T12:00:00.000Z");
    const e4 = await wave("e4", 5, "2044-02-01T13:00:00.000Z");
    const e5 = await wave("e5", 5, "2044-02-01T14:00:00.000Z");
    const e6 = await wave("e6", 5, "2044-02-01T15:00:00.000Z");
    const e7 = await wave("e7", 7, "2044-02-15T15:00:00.000Z");
    dutyHeld.add(e5.entry.id);

    const judges: Awaited<ReturnType<typeof surfer>>[] = [];
    for (let index = 0; index < 8; index += 1) judges.push(await surfer(db, prefix, `judge${index}`));
    // A judge with no athlete profile: opened under the account display name, never null.
    const plain = await judgeWithoutProfile(db, prefix, "plain judge");
    judges.push(plain as never);
    async function ballots(entryId: string, rows: [number, "PUBLIC" | "RANKED" | "LEGENDS", number][]) {
      for (const [judge, college, place] of rows) {
        await db.ballot.create({
          data: { userId: judges[judge]!.id, entryId, college, isoYear: 2044, isoWeek: 5, status: "SEALED", hi: 9, place, sealedAt: new Date("2044-02-03T12:00:00.000Z") },
        });
      }
    }
    const split = (pub: number[], ranked: number[]) =>
      [...pub.map((place, i) => [i, "PUBLIC", place] as [number, "PUBLIC", number]), ...ranked.map((place, i) => [i + 4, "RANKED", place] as [number, "RANKED", number])];
    await ballots(e1.entry.id, split([1, 1, 2, 2], [1, 2, 1, 1]));
    await ballots(e2.entry.id, split([2, 2, 2, 2], [3, 3, 3, 3]));
    await ballots(e3.entry.id, split([3, 3, 3, 3], [2, 2, 2, 2]));
    await ballots(e4.entry.id, split([1, 1, 1, 1], [1]));
    await ballots(e5.entry.id, [...split([1, 1, 1, 1], [1, 1, 1, 1]), [8, "PUBLIC", 1]]);
    // The athlete's own ballot never counts (verdict.ts own-ballot rule).
    await db.ballot.create({
      data: { userId: e1.owner.id, entryId: e1.entry.id, college: "LEGENDS", isoYear: 2044, isoWeek: 5, status: "SEALED", hi: 9, place: 9, sealedAt: new Date("2044-02-03T12:00:00.000Z") },
    });

    const firstLog = (await db.publicLogEvent.aggregate({ _max: { id: true } }))._max.id ?? BigInt(0);
    const now = new Date("2044-02-08T15:00:00.000Z"); // Monday noon UTC after week 5 closed
    const result = await runMondayVerdict(now);
    const run = await db.verdictRun.findFirstOrThrow({ orderBy: { createdAt: "desc" } });

    // What the code publishes on the working tables. This exact board was produced by lib/verdict.ts at
    // staging 1cb2d4b (before this change) on this fixture: worst first, e2 at 3, then e3 at 3 in front of it
    // (Ranked breaks the Public tie), then e1 at 2; every insert shifts the rows at or below its place.
    const placements = await db.placement.findMany({ where: { boardId: board.id }, orderBy: { place: "asc" } });
    const published = placements.map((row) => `${names.get(row.entryId)}@${row.place}`);
    expect(published).toEqual(["p1@1", "e1@2", "p2@3", "e3@4", "e2@5", "p4@7"]);
    expect(result).toEqual({ placed: 3, held: 3 });
    expect((await db.entry.findUniqueOrThrow({ where: { id: e4.entry.id } })).holdReason).toBe("QUORUM");
    expect((await db.entry.findUniqueOrThrow({ where: { id: e7.entry.id } })).status).toBe("SUBMITTED");

    const rows = await db.publicLogEvent.findMany({ where: { id: { gt: firstLog } }, orderBy: { id: "asc" } });
    const log: LogRow[] = rows.map((row) => ({ tipo: row.type, conteudo: row.content }));
    const resultEvent = rows.find((row) => row.type === "result" && JSON.parse(row.content).run.id === run.id)!;
    const output = JSON.parse(resultEvent.content).output;
    const key = contestKeyOf({ theme: theme.id, category: "OPEN", sex: "M" });
    expect(output.boardsAfter[key].map((row: { entry: string; place: number }) => `${names.get(row.entry)}@${row.place}`)).toEqual(published);
    expect(output.held).toEqual(
      [
        { entry: e4.entry.id, reason: "held_quorum" },
        { entry: e5.entry.id, reason: "held_duty" },
        { entry: e6.entry.id, reason: "held_no_place" },
      ].sort((a, b) => (a.entry < b.entry ? -1 : 1)),
    );

    // At close each judge's final ballot is opened under the judge's public profile identifier (ORDEM 12/12
    // nº 2), with salt and college tags; it matches its commitment and is the last of its chain.
    const openings = rows.filter((row) => row.type === "ballot_opening").map((row) => JSON.parse(row.content));
    const mine = openings.filter((opening) => opening.run === run.id && opening.round.contest.theme === theme.id);
    const publicName = (user: { id: string; name: string; athlete?: { slug: string } | null }) =>
      user.athlete?.slug
        ? judgePublicName({ slug: user.athlete.slug, name: user.name })
        : minorJudgeCode(user.id, receiptHmacSecret());
    expect(mine.map((opening) => opening.judge).sort()).toEqual([...judges, e1.owner].map(publicName).sort());
    expect(mine.map((opening) => opening.judge)).toContain(minorJudgeCode(plain.id, receiptHmacSecret()));
    expect(mine.map((opening) => opening.judge)).not.toContain("plain judge");
    for (const opening of mine) expect(typeof opening.judge === "string" && opening.judge.length > 0).toBe(true);
    for (const opening of mine) {
      expect(commitmentOf(opening.ballot, opening.salt)).toBe(opening.commitment);
      for (const item of JSON.parse(opening.ballot).items) expect(["PUBLIC", "RANKED", "LEGENDS"]).toContain(item.college);
    }
    for (const user of [...judges, e1.owner]) expect(JSON.stringify(mine)).not.toContain(user.id);
    expect(checkOpenings(log)).toBeNull();
    expect(JSON.parse(resultEvent.content).excluded).toEqual([{ judge: e1.owner.athlete!.slug, entry: e1.entry.id }]);

    // A held wave decided again next Monday reuses the openings already in the log: none is opened twice.
    const secondRun = await runMondayVerdict(new Date("2044-02-15T15:00:00.000Z"));
    expect(secondRun.placed).toBe(0);
    const reopened = await db.publicLogEvent.findMany({ where: { type: "ballot_opening", id: { gt: firstLog } } });
    expect(reopened.length).toBe(openings.length);

    const replay = replayRun(log, run.id);
    expect(replay.match).toBe(true);

    // Deleting a row of the working tables does not change the result the log gives.
    await db.ballot.deleteMany({ where: { entryId: e1.entry.id } });
    await db.placement.deleteMany({ where: { entryId: e2.entry.id } });
    const again = replayRun(log, run.id);
    expect(again.recomputed).toBe(replay.recomputed);
    expect(again.published).toBe(replay.published);
  });
});
