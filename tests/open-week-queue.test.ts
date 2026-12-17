import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { copy } from "@/lib/i18n";
import { judgingHoldByEntry, judgingHoldCopy } from "@/lib/entry-hold";
import { ensureWeeklyQueue, loadRankSession, saveRankingOrder } from "@/lib/judge-queue";
import { entryInOpenJudgingWeek, sealWeekOpen } from "@/lib/iso-week";
import { rememberWatch, watchSecret, type WatchJar } from "@/lib/judge-watch";

const SUNDAY = new Date("2026-12-07T02:59:59.999Z");
const MONDAY = new Date("2026-12-07T03:00:01.000Z");
const CLOSED = { isoYear: 2026, isoWeek: 49 };
const OPEN = { isoYear: 2026, isoWeek: 50 };

describe("open judging week", () => {
  it("hands the judge that week's ballot on Sunday and only the new week on Monday", () => {
    expect(entryInOpenJudgingWeek(CLOSED, SUNDAY)).toBe(true);
    expect(entryInOpenJudgingWeek(OPEN, SUNDAY)).toBe(false);
    expect(sealWeekOpen(CLOSED, SUNDAY)).toBe(true);
    expect(entryInOpenJudgingWeek(CLOSED, MONDAY)).toBe(false);
    expect(entryInOpenJudgingWeek(OPEN, MONDAY)).toBe(true);
    expect(sealWeekOpen(CLOSED, MONDAY)).toBe(false);
    const drawn = [CLOSED, OPEN].filter((entry) => entryInOpenJudgingWeek(entry, SUNDAY));
    expect(drawn).toEqual([CLOSED]);
    const next = [CLOSED, OPEN].filter((entry) => entryInOpenJudgingWeek(entry, MONDAY));
    expect(next).toEqual([OPEN]);
  });

  it("releases the new week's wave once three seals land in that judging week", () => {
    const before = judgingHoldCopy(3, "pt");
    const after = judgingHoldCopy(0, "pt", false, true);
    expect(before.counter).toBe("0 de 3");
    expect(before.label).toBe("Retida até você julgar 3 ondas (0 de 3)");
    expect(after.counter.startsWith("3 de 3")).toBe(true);
    expect(after.label).toBeNull();
  });

  it("uses the Sunday close sentence only for a closed-week seal", () => {
    expect(copy("en").weekClosed).toBe("Judging for that week closed on Sunday at 23:59 UTC−03.");
    expect(copy("pt").weekClosed).toBe("O julgamento daquela semana fechou no domingo às 23:59 UTC−03.");
    expect(copy("en").notSaved).toBe("That place was not saved. Try again.");
    expect(copy("en").watchFloor).toBe("Watch the whole clip, the longest wave on screen, then confirm this place.");
    expect(copy("pt").watchFloor).toBe("Assista ao clipe inteiro, a onda mais longa na tela, e depois confirme este lugar.");
  });
});

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `open-week-${Date.now()}`;

describe.skipIf(!local)("open judging week on a local database", () => {
  const previous = process.env.GSR_TEST_NOW;
  let seasonId = "";
  let tubeId = "";
  let aerialId = "";

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = SUNDAY.toISOString();
    if (!prisma) return;
    const season = await prisma.season.upsert({
      where: { vintage: 2026 },
      update: {},
      create: {
        vintage: 2026,
        name: "Preseason 2026",
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2026-12-31"),
        ageAsOf: new Date("2026-12-31"),
        countsForRanking: false,
      },
    });
    seasonId = season.id;
    for (const [slug, name] of [
      ["best-tube", "Best Tube"],
      ["best-aerial", "Best Aerial"],
    ] as const) {
      await prisma.theme.upsert({
        where: { seasonId_slug: { seasonId, slug } },
        update: {},
        create: {
          seasonId,
          slug,
          name,
          namePt: name,
          finaleOn: new Date("2026-12-31"),
          sortOrder: slug === "best-tube" ? 1 : 2,
          open: true,
          junior: false,
          masters40: true,
          masters50: false,
          oceanOnly: false,
          poolOnly: false,
        },
      });
    }
    tubeId = (await prisma.theme.findFirst({ where: { seasonId, slug: "best-tube" } }))!.id;
    aerialId = (await prisma.theme.findFirst({ where: { seasonId, slug: "best-aerial" } }))!.id;
  });

  afterAll(async () => {
    if (previous == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previous;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  async function surfer(name: string) {
    return prisma!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: hashSync("open-week-test-only", 4),
        role: "ATHLETE",
        judgeOnboardedAt: SUNDAY,
        birthDate: new Date("1990-04-04"),
        athlete: {
          create: {
            displayName: name,
            slug: `${prefix}-${name}`,
            sex: "M",
            birthDate: new Date("1990-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
  }

  async function wave(athleteId: string, themeId: string, week: { isoYear: number; isoWeek: number }) {
    return prisma!.entry.create({
      data: {
        athleteId,
        themeId,
        seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/${athleteId}-${themeId}-${week.isoWeek}`,
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
  }

  it("keeps Sunday on the open week, then draws and seals only the new week on Monday", async () => {
    if (!prisma) return;
    const sundayJudge = await surfer("sunday");
    const mondayJudge = await surfer("monday");
    const others = await Promise.all([1, 2, 3, 4, 5].map((n) => surfer(`other-${n}`)));
    const closedWaves = await Promise.all(others.map((person) => wave(person.athlete!.id, aerialId, CLOSED)));
    await Promise.all(others.slice(0, 3).map((person) => wave(person.athlete!.id, aerialId, OPEN)));
    await wave(sundayJudge.athlete!.id, tubeId, OPEN);
    const own = await wave(mondayJudge.athlete!.id, tubeId, OPEN);
    await prisma.ballot.createMany({
      data: closedWaves.map((entry) => ({
        userId: mondayJudge.id,
        entryId: entry.id,
        college: "RANKED" as const,
        isoYear: CLOSED.isoYear,
        isoWeek: CLOSED.isoWeek,
        status: "OPEN" as const,
        boardEntryIds: [],
        lo: 0,
        hi: 0,
      })),
    });

    process.env.GSR_TEST_NOW = SUNDAY.toISOString();
    const sunday = await ensureWeeklyQueue(sundayJudge.id);
    expect(sunday.ballot).not.toBeNull();
    const sundayBallot = await prisma.ballot.findUnique({
      where: { id: sunday.ballot!.id },
      include: { entry: { select: { isoYear: true, isoWeek: true } } },
    });
    expect(sundayBallot?.entry.isoWeek).toBe(CLOSED.isoWeek);
    const sundayRows = await prisma.ballot.findMany({
      where: { userId: sundayJudge.id, status: "OPEN" },
      include: { entry: { select: { isoYear: true, isoWeek: true } } },
    });
    expect(sundayRows.length).toBe(5);
    expect(sundayRows.every((row) => entryInOpenJudgingWeek(row.entry, SUNDAY))).toBe(true);

    process.env.GSR_TEST_NOW = MONDAY.toISOString();
    const monday = await ensureWeeklyQueue(mondayJudge.id);
    expect(monday.ballot).not.toBeNull();
    const mondayBallot = await prisma.ballot.findUnique({
      where: { id: monday.ballot!.id },
      include: { entry: { select: { isoYear: true, isoWeek: true } } },
    });
    expect(mondayBallot?.entry.isoWeek).toBe(OPEN.isoWeek);
    const stillClosed = await prisma.ballot.findMany({
      where: { userId: mondayJudge.id, entryId: { in: closedWaves.map((row) => row.id) } },
    });
    expect(stillClosed).toHaveLength(5);
    expect(stillClosed.every((row) => row.status === "OPEN")).toBe(true);

    const ranking = await loadRankSession(mondayJudge.id, monday.ballot!.id);
    expect(ranking).not.toBeNull();
    const openIds = ranking!.cards.filter((card) => card.key.startsWith("b:")).map((card) => card.key.slice(2));
    expect(openIds.length).toBeGreaterThanOrEqual(3);
    const openRows = await prisma.ballot.findMany({
      where: { id: { in: openIds } },
      include: { entry: { select: { isoWeek: true } } },
    });
    expect(openRows.every((row) => row.entry.isoWeek === OPEN.isoWeek)).toBe(true);
    expect(ranking!.cards.some((card) => stillClosed.some((row) => card.key === `b:${row.id}`))).toBe(false);

    const before = await judgingHoldByEntry(prisma, mondayJudge.id);
    expect(before.get(own.id)?.held).toBe(true);
    expect(judgingHoldCopy(before.get(own.id)!.remaining, "pt").counter).toBe("0 de 3");

    const secret = watchSecret();
    const servedAt = MONDAY.getTime() - 20_000;
    const map = new Map<string, string>();
    const jar: WatchJar = {
      get: (name) => (map.has(name) ? { value: map.get(name)! } : undefined),
      getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
      set: (name, value) => {
        if (!value) map.delete(name);
        else map.set(name, value);
      },
    };
    for (const row of openRows) {
      rememberWatch(jar, { userId: mondayJudge.id, ballotId: row.id, entryId: row.entryId, secret, now: servedAt });
    }
    const closed = stillClosed[0]!;
    expect(await saveRankingOrder(mondayJudge.id, closed.id, `b:${closed.id}`, jar.getAll(), MONDAY.getTime())).toBe("closed");
    const order = [`b:${closed.id}`, ...openIds.map((id) => `b:${id}`)].join(",");
    expect(await saveRankingOrder(mondayJudge.id, monday.ballot!.id, order, jar.getAll(), MONDAY.getTime())).toBe("saved");

    const closedAfter = await prisma.ballot.findUnique({ where: { id: closed.id } });
    expect(closedAfter?.status).toBe("OPEN");
    const sealed = await prisma.ballot.findMany({ where: { id: { in: openIds } } });
    expect(sealed.every((row) => row.status === "SEALED")).toBe(true);

    const after = await judgingHoldByEntry(prisma, mondayJudge.id);
    expect(after.get(own.id)).toEqual({ held: false, remaining: 0, waived: false });
    expect(judgingHoldCopy(0, "en", false, true).counter.startsWith("3 of 3")).toBe(true);
    expect(judgingHoldCopy(0, "pt", false, true).counter.startsWith("3 de 3")).toBe(true);
  });
});
