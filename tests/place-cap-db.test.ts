import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { judgingWeek } from "@/lib/iso-week";
import { placeOnStackResult } from "@/lib/judge-queue";
import { rememberWatch, watchCookieName, watchSecret, WATCH_CLIP_CAP, type WatchJar } from "@/lib/judge-watch";
import { openBallotWatchKeep } from "@/lib/watch-keep";

/**
 * GD-64 / Kai 08/12: a judge with a long list plays far more than 40 clips. The new wave's and
 * the picked neighbours' watch cookies must survive the 40-cookie cap, and the save must be
 * accepted after the 10 s floor, never before.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `place-cap-${Date.now()}`;
const openWeek = judgingWeek(new Date());

describe.skipIf(!local)("placement after more than 40 clip plays", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  beforeAll(() => {
    process.env.GSR_TEST_NOW = "2041-06-15T15:00:00.000Z";
  });
  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("keeps the new wave and both neighbours past the cap and accepts the save after 10 s", async () => {
    if (!prisma) return;
    const season = await prisma.season.upsert({
      where: { vintage: 2041 },
      update: {},
      create: { vintage: 2041, name: "Season Fifteen", startsOn: new Date("2040-11-01"), endsOn: new Date("2041-10-31"), ageAsOf: new Date("2041-10-31") },
    });
    const theme = await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
      update: {},
      create: { seasonId: season.id, slug: "best-tube", name: "Best Tube", namePt: "Best Tube", finaleOn: new Date("2041-10-31"), sortOrder: 1, open: true, junior: false, masters40: true, masters50: false, oceanOnly: false, poolOnly: false },
    });
    async function surfer(name: string, sex: "M" | "W") {
      return prisma!.user.create({
        data: {
          email: `${prefix}-${name}@example.com`,
          name,
          passwordHash: hashSync("place-cap-test-only", 4),
          role: "ATHLETE",
          judgeOnboardedAt: new Date(),
          athlete: { create: { displayName: name, slug: `${prefix}-${name}`, sex, birthDate: new Date("1996-04-04"), country: "BR", verification: "VERIFIED", hashtags: [] } },
        },
        include: { athlete: true },
      });
    }
    async function entry(name: string) {
      const athlete = await surfer(name, "M");
      return prisma!.entry.create({
        data: { athleteId: athlete.athlete!.id, themeId: theme.id, seasonId: season.id, environment: "OCEAN", videoUrl: `https://video.gsr.surf/demo/cap/${name}`, isoYear: openWeek.isoYear, isoWeek: openWeek.isoWeek, tollCents: 0, status: "SUBMITTED", category: "OPEN", sex: "M" },
      });
    }
    const judge = await surfer("judge", "W");
    const sealed = [];
    for (let index = 0; index < 3; index += 1) {
      const row = await entry(`s${index}`);
      sealed.push(
        await prisma.ballot.create({
          data: { userId: judge.id, entryId: row.id, college: "PUBLIC", isoYear: openWeek.isoYear, isoWeek: openWeek.isoWeek, status: "SEALED", place: index + 1, sealedAt: new Date(Date.now() - 60_000 + index), boardEntryIds: [], lo: 0, hi: 0 },
        }),
      );
    }
    const incomingEntry = await entry("new");
    const open = await prisma.ballot.create({
      data: { userId: judge.id, entryId: incomingEntry.id, college: "PUBLIC", isoYear: openWeek.isoYear, isoWeek: openWeek.isoWeek, status: "OPEN", boardEntryIds: [], lo: 0, hi: 0 },
    });

    const map = new Map<string, string>();
    const store: WatchJar = {
      get: (name) => (map.has(name) ? { value: map.get(name)! } : undefined),
      getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
      set(name, value, options?: { maxAge?: number }) {
        if (!value || options?.maxAge === 0) map.delete(name);
        else map.set(name, value);
      },
    };
    const secret = watchSecret();
    // Served the way the routes serve: keep comes from the judge's open ballots when the jar is full.
    async function serve(ballotId: string, entryId: string, now: number) {
      rememberWatch(store, { userId: judge.id, ballotId, entryId, secret, now, keep: await openBallotWatchKeep(judge.id, store) });
    }
    const start = Date.now() - 60_000;
    let now = start;
    await serve(open.id, incomingEntry.id, now);
    // 50 other clips with cookies first (earlier ballots, ranking, many re-picks), plus Range re-requests: 100 serves.
    for (let index = 0; index < 50; index += 1) {
      await serve(`other-ballot-${index}`, `other-${index}`, (now += 100));
      await serve(`other-ballot-${index}`, `other-${index}`, (now += 20));
    }
    expect(map.size).toBeLessThanOrEqual(WATCH_CLIP_CAP);
    // Pick place 2: neighbours are #1 above and #2 below. The panel serves both, with Range re-requests.
    const pickAt = (now += 1_000);
    for (let step = 0; step < 30; step += 1) {
      await serve(sealed[0]!.id, sealed[0]!.entryId, pickAt + step * 50);
      await serve(sealed[1]!.id, sealed[1]!.entryId, pickAt + step * 50 + 10);
    }
    // 45 more list plays on desktop use ?browse=1 and set no cookie: nothing to serve here.
    for (const [ballotId, entryId] of [
      [open.id, incomingEntry.id],
      [sealed[0]!.id, sealed[0]!.entryId],
      [sealed[1]!.id, sealed[1]!.entryId],
    ] as const) {
      expect(map.has(watchCookieName(secret, judge.id, ballotId, entryId))).toBe(true);
    }
    const early = await placeOnStackResult(judge.id, open.id, 2, store.getAll(), pickAt + 5_000);
    expect(early.outcome).toBe("early");
    // The latest first serve is the second neighbour at pickAt + 10 ms: the floor ends 10 s after it.
    const saved = await placeOnStackResult(judge.id, open.id, 2, store.getAll(), pickAt + 10 + 10_000);
    expect(saved.outcome).toBe("sealed");
    const row = await prisma.ballot.findUniqueOrThrow({ where: { id: open.id } });
    expect(row.status).toBe("SEALED");
    expect(row.place).toBe(2);
  });
});
