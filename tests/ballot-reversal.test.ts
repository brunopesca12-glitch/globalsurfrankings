import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { isoWeek, sealWeekOpen } from "@/lib/iso-week";
import { canReverseSeal, undoStackPlacement } from "@/lib/judge-queue";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `reversal-${Date.now()}`;

describe("placement changes until judging closes", () => {
  it("allows any number of changes through Sunday 23:59:59.999 UTC−03", () => {
    const sealedAt = new Date("2026-12-06T20:00:00.000Z");
    const now = new Date("2026-12-06T23:59:20.000Z");
    const last = new Date("2026-12-07T02:59:59.999Z");
    const turned = new Date("2026-12-07T03:00:00.000Z");
    expect(canReverseSeal({ reversalCount: 0, sealedAt, now })).toBe(true);
    expect(canReverseSeal({ reversalCount: 4, sealedAt, now: last })).toBe(true);
    expect(canReverseSeal({ reversalCount: 0, sealedAt, now: turned })).toBe(false);
    const tuesdayWeek10 = new Date("2026-03-03T15:00:00.000Z");
    const endWeek10 = new Date("2026-03-09T02:59:59.999Z");
    const nextWeek = new Date("2026-03-09T03:00:00.000Z");
    expect(isoWeek(tuesdayWeek10).isoWeek).toBe(10);
    expect(canReverseSeal({ reversalCount: 0, sealedAt: tuesdayWeek10, now: endWeek10 })).toBe(true);
    expect(sealWeekOpen({ isoYear: 2026, isoWeek: 10 }, endWeek10)).toBe(true);
    expect(canReverseSeal({ reversalCount: 0, sealedAt: tuesdayWeek10, now: nextWeek })).toBe(false);
    expect(sealWeekOpen({ isoYear: 2026, isoWeek: 10 }, nextWeek)).toBe(false);
    expect(readFileSync("lib/judge-queue.ts", "utf8")).not.toContain("20:59");
    expect(canReverseSeal({ reversalCount: 0, sealedAt: new Date("2026-03-01T15:00:00.000Z"), now: tuesdayWeek10 })).toBe(false);
  });

  it("reopens inside the judging window and does not cap the count", () => {
    const source = readFileSync("lib/judge-queue.ts", "utf8");
    expect(source).toContain("judgingWeek(input.sealedAt)");
    expect(source).toContain("sealedAt: { gte: sealWeek.start, lt: sealWeek.end }");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("sealedAt: latest.sealedAt");
    expect(source).not.toContain("reversalCount: 0");
    expect(source).toContain("reversalCount: { increment: 1 }");
    expect(source).toContain("reopened.count !== 1");
  });
});

describe.skipIf(!local)("one reversal against postgres", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  beforeAll(() => {
    process.env.GSR_TEST_NOW = "2027-06-15T15:00:00.000Z";
  });
  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("reopens a sealed place once and refuses the second reversal", async () => {
    if (!prisma) return;
    const season = await prisma.season.upsert({
      where: { vintage: 2042 },
      update: {},
      create: {
        vintage: 2042,
        name: "Reversal 2042",
        startsOn: new Date("2041-11-01"),
        endsOn: new Date("2042-10-31"),
        ageAsOf: new Date("2042-10-31"),
      },
    });
    const theme = await prisma.theme.upsert({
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
    const judge = await prisma.user.create({
      data: { email: `${prefix}-judge@example.com`, name: "Judge", passwordHash: hashSync("x", 4) },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `${prefix}-surfer@example.com`,
        name: "Surfer",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: {
            displayName: "Surfer",
            slug: `${prefix}-surfer`,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const entry = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/wave`,
        isoYear: 2027,
        isoWeek: 6,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
    const ballot = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        college: "PUBLIC",
        isoYear: 2027,
        isoWeek: 6,
        status: "SEALED",
        hi: 1,
        place: 1,
        sealedAt: new Date("2027-02-08T12:00:00.000Z"),
      },
    });
    const during = new Date("2027-02-08T12:00:00.000Z");
    expect(await undoStackPlacement(judge.id, ballot.id, during)).toBe("undone");
    const once = await prisma.ballot.findUnique({ where: { id: ballot.id } });
    expect(once?.status).toBe("OPEN");
    expect(once?.place).toBeNull();
    expect(once?.reversalCount).toBe(1);
    await prisma.ballot.update({
      where: { id: ballot.id },
      data: { status: "SEALED", place: 1, sealedAt: during },
    });
    expect(await undoStackPlacement(judge.id, ballot.id, during)).toBe("undone");
    expect((await prisma.ballot.findUnique({ where: { id: ballot.id } }))?.reversalCount).toBe(2);
  });

  it("reopens once at Sunday 20:59:20 São Paulo and refuses at 21:00:20", async () => {
    if (!prisma) return;
    const season = await prisma.season.upsert({
      where: { vintage: 2043 },
      update: {},
      create: {
        vintage: 2043,
        name: "Reversal 2043",
        startsOn: new Date("2042-11-01"),
        endsOn: new Date("2043-10-31"),
        ageAsOf: new Date("2043-10-31"),
      },
    });
    const theme = await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "best-tube",
        name: "Best Tube",
        namePt: "Best Tube",
        finaleOn: new Date("2026-12-31"),
        sortOrder: 1,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: false,
      },
    });
    const judge = await prisma.user.create({
      data: { email: `${prefix}-clock@example.com`, name: "Clock", passwordHash: hashSync("x", 4) },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `${prefix}-clock-surfer@example.com`,
        name: "Clock Surfer",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: {
            displayName: "Clock Surfer",
            slug: `${prefix}-clock-surfer`,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    async function sealedBallot(tag: string, athleteId: string, sealedAt = new Date("2026-12-06T20:00:00.000Z")) {
      const entry = await prisma!.entry.create({
        data: {
          athleteId,
          themeId: theme.id,
          seasonId: season.id,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/${prefix}/${tag}`,
          isoYear: 2026,
          isoWeek: 49,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
      return prisma!.ballot.create({
        data: {
          userId: judge.id,
          entryId: entry.id,
          college: "PUBLIC",
          isoYear: 2026,
          isoWeek: 49,
          status: "SEALED",
          hi: 1,
          place: 1,
          sealedAt,
        },
      });
    }
    const other = await prisma.user.create({
      data: {
        email: `${prefix}-clock-other@example.com`,
        name: "Other",
        passwordHash: hashSync("x", 4),
        athlete: {
          create: {
            displayName: "Other",
            slug: `${prefix}-clock-other`,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const open = await sealedBallot("open", surfer.athlete!.id);
    const still = new Date("2026-12-06T23:59:20.000Z");
    expect(await undoStackPlacement(judge.id, open.id, still)).toBe("undone");
    await prisma.ballot.update({
      where: { id: open.id },
      data: { status: "SEALED", place: 1, sealedAt: new Date("2026-12-06T20:00:00.000Z") },
    });
    expect(await undoStackPlacement(judge.id, open.id, still)).toBe("undone");
    const shut = await sealedBallot("shut", other.athlete!.id, new Date("2026-12-06T23:30:00.000Z"));
    const turned = new Date("2026-12-07T03:00:20.000Z");
    expect(await undoStackPlacement(judge.id, shut.id, turned)).toBe("closed");
    const kept = await prisma.ballot.findUnique({ where: { id: shut.id } });
    expect(kept?.status).toBe("SEALED");
    expect(kept?.place).toBe(1);
    expect(kept?.reversalCount).toBe(0);
  });

  it("undoes a week-9 ballot sealed on Tuesday of week 10 until that Sunday", async () => {
    if (!prisma) return;
    const season = await prisma.season.upsert({
      where: { vintage: 2043 },
      update: {},
      create: {
        vintage: 2043,
        name: "Reversal 2043",
        startsOn: new Date("2042-11-01"),
        endsOn: new Date("2043-10-31"),
        ageAsOf: new Date("2043-10-31"),
      },
    });
    const theme = await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "best-tube",
        name: "Best Tube",
        namePt: "Best Tube",
        finaleOn: new Date("2026-12-31"),
        sortOrder: 1,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: false,
      },
    });
    const judge = await prisma.user.create({
      data: { email: `${prefix}-seal-week@example.com`, name: "Seal Week", passwordHash: hashSync("x", 4) },
    });
    async function athlete(tag: string) {
      const user = await prisma!.user.create({
        data: {
          email: `${prefix}-seal-${tag}@example.com`,
          name: tag,
          passwordHash: hashSync("x", 4),
          athlete: {
            create: {
              displayName: tag,
              slug: `${prefix}-seal-${tag}`,
              sex: "M",
              birthDate: new Date("1996-04-04"),
              country: "BR",
              verification: "VERIFIED",
              hashtags: [],
            },
          },
        },
        include: { athlete: true },
      });
      return user.athlete!.id;
    }
    const sealedAt = new Date("2026-03-03T15:00:00.000Z");
    async function ballotFor(tag: string) {
      const entry = await prisma!.entry.create({
        data: {
          athleteId: await athlete(tag),
          themeId: theme.id,
          seasonId: season.id,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/${prefix}/${tag}`,
          isoYear: 2026,
          isoWeek: 9,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
      return prisma!.ballot.create({
        data: {
          userId: judge.id,
          entryId: entry.id,
          college: "PUBLIC",
          isoYear: 2026,
          isoWeek: 9,
          status: "SEALED",
          hi: 1,
          place: 1,
          sealedAt,
        },
      });
    }
    const last = new Date("2026-03-09T02:59:59.999Z");
    const open = await ballotFor("open");
    expect(canReverseSeal({ reversalCount: open.reversalCount, sealedAt: open.sealedAt, now: last })).toBe(true);
    expect(await undoStackPlacement(judge.id, open.id, last)).toBe("undone");
    const reopened = await prisma.ballot.findUnique({ where: { id: open.id } });
    expect(reopened?.status).toBe("OPEN");
    expect(reopened?.isoWeek).toBe(9);
    expect(reopened?.reversalCount).toBe(1);
    const shut = await ballotFor("shut");
    const before = await prisma.ballot.findUnique({ where: { id: shut.id } });
    const after = new Date("2026-03-09T03:00:00.000Z");
    expect(canReverseSeal({ reversalCount: shut.reversalCount, sealedAt: shut.sealedAt, now: after })).toBe(false);
    expect(await undoStackPlacement(judge.id, shut.id, after)).toBe("closed");
    const kept = await prisma.ballot.findUnique({ where: { id: shut.id } });
    expect(kept).toEqual(before);
  });
});
