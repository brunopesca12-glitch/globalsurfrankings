import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { isoWeek } from "@/lib/iso-week";

/**
 * S2 on staging (2026-12-04): six judges at once, three got Prisma P2028 on GET /judge/ballot.
 * ensureWeeklyQueue held a pooled connection for its whole decision on every page render.
 * Needs the local Postgres the db project already uses.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prefix = `queue-conc-${Date.now()}`;
const NOW = "2026-12-02T15:00:00.000Z";

describe.skipIf(!local)("ensureWeeklyQueue under concurrency", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  const previousUrl = process.env.DATABASE_URL;
  const prisma = local ? new PrismaClient() : null;
  let seasonId = "";
  let themeId = "";
  const judgeIds: string[] = [];

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = NOW;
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
    const theme = await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId, slug: "best-tube" } },
      update: {},
      create: {
        seasonId,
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
    themeId = theme.id;
    const week = isoWeek(new Date(NOW));
    const hash = hashSync("queue-conc-test-only", 4);
    // Twelve surfers with one submitted wave each, all in one edition.
    for (let i = 0; i < 12; i += 1) {
      const user = await prisma.user.create({
        data: {
          email: `${prefix}-surfer${i}@example.com`,
          name: `surfer${i}`,
          passwordHash: hash,
          birthDate: new Date("1990-04-04"),
          athlete: {
            create: {
              displayName: `surfer${i}`,
              slug: `${prefix}-surfer${i}`,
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
      await prisma.entry.create({
        data: {
          athleteId: user.athlete!.id,
          themeId,
          seasonId,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/demo/conc/${prefix}-${i}`,
          isoYear: week.isoYear,
          isoWeek: week.isoWeek,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
    }
    // Plain judges, no wave of their own, so every wave is eligible.
    for (let i = 0; i < 6; i += 1) {
      const judge = await prisma.user.create({
        data: {
          email: `${prefix}-judge${i}@example.com`,
          name: `judge${i}`,
          passwordHash: hash,
          birthDate: new Date("1990-04-04"),
          judgeOnboardedAt: new Date(NOW),
        },
      });
      judgeIds.push(judge.id);
    }
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    process.env.DATABASE_URL = previousUrl;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("six judges draw at once on a tiny pool: no P2028, one full queue each, no duplicates", async () => {
    if (!prisma) return;
    // A pool of two is far smaller than the staging function's, so any connection hog shows.
    vi.resetModules();
    delete (globalThis as { prisma?: unknown }).prisma;
    const url = new URL(databaseUrl);
    url.searchParams.set("connection_limit", "2");
    process.env.DATABASE_URL = url.toString();
    const { ensureWeeklyQueue } = await import("@/lib/judge-queue");
    const { prisma: appPrisma } = await import("@/lib/db");

    const results = await Promise.allSettled(judgeIds.map((id) => ensureWeeklyQueue(id)));
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
      expect(result.value.college).not.toBeNull();
      expect(result.value.ballot).not.toBeNull();
    }
    for (const id of judgeIds) {
      const rows = await prisma.ballot.findMany({ where: { userId: id } });
      expect(rows).toHaveLength(WEEKLY_JUDGING_BALLOTS);
      expect(new Set(rows.map((row) => row.entryId)).size).toBe(rows.length);
    }

    // Second render for a judge whose week is drawn: no transaction at all.
    const original = appPrisma.$transaction.bind(appPrisma);
    let opened = 0;
    (appPrisma as unknown as { $transaction: unknown }).$transaction = (...args: unknown[]) => {
      opened += 1;
      return (original as (...a: unknown[]) => unknown)(...args);
    };
    await Promise.all(judgeIds.map((id) => ensureWeeklyQueue(id)));
    expect(opened).toBe(0);
    await appPrisma.$disconnect();
  });

  it("the same judge hitting the draw six times at once still gets exactly one queue", async () => {
    if (!prisma) return;
    vi.resetModules();
    delete (globalThis as { prisma?: unknown }).prisma;
    process.env.DATABASE_URL = databaseUrl;
    const { ensureWeeklyQueue } = await import("@/lib/judge-queue");
    const { prisma: appPrisma } = await import("@/lib/db");
    const week = isoWeek(new Date(NOW));
    const judge = await prisma.user.create({
      data: {
        email: `${prefix}-solo@example.com`,
        name: "solo",
        passwordHash: hashSync("queue-conc-test-only", 4),
        birthDate: new Date("1990-04-04"),
        judgeOnboardedAt: new Date(NOW),
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => ensureWeeklyQueue(judge.id)));
    const rows = await prisma.ballot.findMany({ where: { userId: judge.id } });
    expect(rows.length).toBeLessThanOrEqual(WEEKLY_JUDGING_BALLOTS);
    expect(rows.length).toBe(WEEKLY_JUDGING_BALLOTS);
    expect(new Set(rows.map((row) => row.entryId)).size).toBe(rows.length);
    expect(rows.every((row) => row.isoYear === week.isoYear && row.isoWeek === week.isoWeek)).toBe(true);
    await appPrisma.$disconnect();
  });
});
