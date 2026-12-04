import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { judgingWeek } from "@/lib/iso-week";
import { openFreshComparison } from "@/lib/fresh-ballot";
import { ensureWeeklyQueue, loadRankSession, saveRankingOrder } from "@/lib/judge-queue";
import { entryIdFromWatchSrc, rememberWatch, watchSecret, type WatchJar } from "@/lib/judge-watch";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `flow-test-${Date.now()}`;
const TEST_NOW = new Date("2040-06-15T15:00:00.000Z");
const openWeek = judgingWeek(TEST_NOW);

async function ensureSeason() {
  if (!prisma) return;
  const season = await prisma.season.upsert({
    where: { vintage: 2040 },
    update: {},
    create: {
      vintage: 2040,
      name: "Season Fourteen",
      startsOn: new Date("2039-11-01"),
      endsOn: new Date("2040-10-31"),
      ageAsOf: new Date("2040-10-31"),
    },
  });
  await prisma.theme.upsert({
    where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
    update: {},
    create: {
      seasonId: season.id,
      slug: "best-tube",
      name: "Best Tube",
      namePt: "Best Tube",
      finaleOn: new Date("2027-10-31"),
      sortOrder: 1,
      open: true,
      junior: false,
      masters40: true,
      masters50: false,
      oceanOnly: false,
      poolOnly: false,
    },
  });
  return season;
}

describe.skipIf(!local)("judge assignment on a local database", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  beforeAll(() => {
    process.env.GSR_TEST_NOW = TEST_NOW.toISOString();
  });
  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("assigns placed waves, shows the ballot, and saves the ranking", async () => {
    if (!prisma) return;
    const season = await ensureSeason();
    const theme = await prisma.theme.findFirst({ where: { seasonId: season!.id, slug: "best-tube" } });
    expect(theme).toBeTruthy();

    async function surfer(name: string, sex: "M" | "W") {
      const email = `${prefix}-${name}@example.com`;
      const user = await prisma!.user.create({
        data: {
          email,
          name,
          passwordHash: hashSync("judge-flow-test-only", 4),
          role: "ATHLETE",
          judgeOnboardedAt: new Date(),
          athlete: {
            create: {
              displayName: name,
              slug: `${prefix}-${name}`,
              sex,
              birthDate: new Date("1996-04-04"),
              country: "BR",
              verification: "VERIFIED",
              hashtags: [],
            },
          },
        },
        include: { athlete: true },
      });
      return user;
    }

    const judge = await surfer("judge", "W");
    const left = await surfer("left", "M");
    const right = await surfer("right", "M");
    const ranked = await surfer("ranked", "M");
    for (const athlete of [left, right]) {
      await prisma.entry.create({
        data: {
          athleteId: athlete.athlete!.id,
          themeId: theme!.id,
          seasonId: season!.id,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/demo/flow/${athlete.id}`,
          isoYear: openWeek.isoYear,
          isoWeek: openWeek.isoWeek,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
    }
    const published = await prisma.entry.create({
      data: {
        athleteId: ranked.athlete!.id,
        themeId: theme!.id,
        seasonId: season!.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/flow/${ranked.id}`,
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek === 1 ? 2 : 1,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
      },
    });

    const assigned = await openFreshComparison(judge.email);
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    expect(assigned.created).toBeGreaterThanOrEqual(2);
    expect(assigned.entryIds).not.toContain(published.id);

    const desk = await ensureWeeklyQueue(judge.id);
    expect(desk.pending).toBeGreaterThanOrEqual(2);
    expect(desk.ballot).not.toBeNull();
    expect(desk.destination?.edition).toContain("Men");

    const ranking = await loadRankSession(judge.id, desk.ballot!.id);
    expect(ranking).not.toBeNull();
    const ballots = ranking!.cards.filter((card) => card.key.startsWith("b:"));
    expect(ballots.length).toBeGreaterThanOrEqual(2);
    const order = ballots.map((card) => card.key).join(",");
    expect(await saveRankingOrder(judge.id, desk.ballot!.id, order)).toBe("rejected");
    const secret = watchSecret();
    const servedAt = TEST_NOW.getTime() - 20_000;
    const map = new Map<string, string>();
    const store: WatchJar = {
      get(name) {
        const value = map.get(name);
        return value ? { value } : undefined;
      },
      getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
      set(name, value) {
        if (!value) map.delete(name);
        else map.set(name, value);
      },
    };
    for (const card of ranking!.cards) {
      const entryId = entryIdFromWatchSrc(card.src);
      expect(entryId).toBeTruthy();
      const ballotForClip = card.key.startsWith("b:") ? card.key.slice(2) : desk.ballot!.id;
      rememberWatch(store, { userId: judge.id, ballotId: ballotForClip, entryId: entryId!, secret, now: servedAt });
    }
    const saved = await saveRankingOrder(judge.id, desk.ballot!.id, order, store.getAll(), servedAt + 20_000);
    expect(saved).toBe("saved");
    const sealed = await prisma.ballot.count({
      where: { userId: judge.id, status: "SEALED", id: { in: ballots.map((card) => card.key.slice(2)) } },
    });
    expect(sealed).toBe(ballots.length);

    const anchor = await prisma.ballot.findFirst({
      where: { id: desk.ballot!.id },
      select: { college: true, isoYear: true, isoWeek: true },
    });
    const soloEntry = await prisma.entry.create({
      data: {
        athleteId: ranked.athlete!.id,
        themeId: theme!.id,
        seasonId: season!.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/flow/solo-${ranked.id}`,
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "MASTERS_40",
        sex: "W",
      },
    });
    const solo = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: soloEntry.id,
        college: anchor!.college,
        isoYear: anchor!.isoYear,
        isoWeek: anchor!.isoWeek,
        hi: 0,
      },
    });
    const alone = await loadRankSession(judge.id, solo.id);
    expect(alone?.cards).toHaveLength(1);
    const soloOrder = alone!.cards[0]!.key;
    expect(await saveRankingOrder(judge.id, solo.id, soloOrder)).toBe("rejected");
    const soloStore: WatchJar = {
      get(name) {
        const value = map.get(name);
        return value ? { value } : undefined;
      },
      getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
      set(name, value) {
        if (!value) map.delete(name);
        else map.set(name, value);
      },
    };
    const soloEntryId = entryIdFromWatchSrc(alone!.cards[0]!.src);
    rememberWatch(soloStore, {
      userId: judge.id,
      ballotId: solo.id,
      entryId: soloEntryId!,
      secret,
      now: servedAt,
    });
    expect(await saveRankingOrder(judge.id, solo.id, soloOrder, soloStore.getAll(), servedAt + 20_000)).toBe("saved");
    expect(await prisma.ballot.findUnique({ where: { id: solo.id }, select: { status: true } })).toEqual({ status: "SEALED" });
  });
});
