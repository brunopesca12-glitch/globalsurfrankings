import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { probeInsertion } from "@/lib/binary-insertion";
import { judgingWeek } from "@/lib/iso-week";
import { applyBallotComparison, placeOnStack, sealFinishedBallot } from "@/lib/judge-queue";
import { rememberWatch, watchSecret, type WatchJar } from "@/lib/judge-watch";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `seal-test-${Date.now()}`;
const openWeek = judgingWeek(new Date());

async function ensureSeason() {
  if (!prisma) return;
  const season = await prisma.season.upsert({
    where: { vintage: 2041 },
    update: {},
    create: {
      vintage: 2041,
      name: "Season Fifteen",
      startsOn: new Date("2040-11-01"),
      endsOn: new Date("2041-10-31"),
      ageAsOf: new Date("2041-10-31"),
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
      finaleOn: new Date("2041-10-31"),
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

describe.skipIf(!local)("sealing a ballot on a local database", () => {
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

  it("seals on the fourth comparison, and refuses a seat or a placement that was not watched", async () => {
    if (!prisma) return;
    const season = await ensureSeason();
    const theme = await prisma.theme.findFirst({ where: { seasonId: season!.id, slug: "best-tube" } });
    expect(theme).toBeTruthy();

    async function surfer(name: string, sex: "M" | "W") {
      return prisma!.user.create({
        data: {
          email: `${prefix}-${name}@example.com`,
          name,
          passwordHash: hashSync("judge-seal-test-only", 4),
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
    }

    const judge = await surfer("judge", "W");
    const drawnAthlete = await surfer("drawn", "M");
    const secondAthlete = await surfer("second", "M");
    const drawn = await prisma.entry.create({
      data: {
        athleteId: drawnAthlete.athlete!.id,
        themeId: theme!.id,
        seasonId: season!.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/seal/${drawnAthlete.id}`,
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
    const second = await prisma.entry.create({
      data: {
        athleteId: secondAthlete.athlete!.id,
        themeId: theme!.id,
        seasonId: season!.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/seal/${secondAthlete.id}`,
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
    const board = ["p0", "p1", "p2", "p3", "p4", "p5", "p6", "p7"];
    const ballot = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: drawn.id,
        college: "PUBLIC",
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        status: "OPEN",
        boardEntryIds: board,
        lo: 0,
        hi: board.length,
      },
    });

    const bare = await applyBallotComparison(judge.id, ballot.id, "better", []);
    expect(bare).toBe("rejected");

    const secret = watchSecret();
    const servedAt = Date.now() - 20_000;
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
    for (let step = 0; step < 4; step += 1) {
      const row = await prisma.ballot.findFirstOrThrow({ where: { id: ballot.id } });
      const probe = probeInsertion({ lo: row.lo, hi: row.hi });
      expect(probe.kind).toBe("probe");
      if (probe.kind !== "probe") return;
      const probeId = row.boardEntryIds[probe.index]!;
      rememberWatch(store, { userId: judge.id, ballotId: ballot.id, entryId: drawn.id, secret, now: servedAt });
      rememberWatch(store, { userId: judge.id, ballotId: ballot.id, entryId: probeId, secret, now: servedAt });
      if (step === 3) {
        const mid = await prisma.ballot.findFirstOrThrow({ where: { id: ballot.id } });
        expect(mid.lo).toBe(0);
        expect(mid.hi).toBe(1);
        expect(await prisma.ballotComparison.count({ where: { ballotId: ballot.id } })).toBe(3);
      }
      const outcome = await applyBallotComparison(judge.id, ballot.id, "better", store.getAll(), servedAt + 20_000);
      expect(outcome).toBe(step < 3 ? "next" : "sealed");
    }

    const sealed = await prisma.ballot.findFirstOrThrow({ where: { id: ballot.id } });
    expect(sealed.status).toBe("SEALED");
    expect(sealed.lo).toBe(0);
    expect(sealed.hi).toBe(0);
    expect(sealed.place).toBe(1);
    expect(await prisma.ballotComparison.count({ where: { ballotId: ballot.id } })).toBe(4);

    const seat = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: second.id,
        college: "PUBLIC",
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        status: "OPEN",
        boardEntryIds: [],
        lo: 0,
        hi: 0,
      },
    });
    expect(await sealFinishedBallot(judge.id, seat.id, [])).toBe("rejected");
    rememberWatch(store, { userId: judge.id, ballotId: seat.id, entryId: second.id, secret, now: servedAt });
    expect(await sealFinishedBallot(judge.id, seat.id, store.getAll(), servedAt + 20_000)).toBe("sealed");

    const placed = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: (
          await prisma.entry.create({
            data: {
              athleteId: (await surfer("third", "M")).athlete!.id,
              themeId: theme!.id,
              seasonId: season!.id,
              environment: "OCEAN",
              videoUrl: `https://video.gsr.surf/demo/seal/third`,
              isoYear: openWeek.isoYear,
              isoWeek: openWeek.isoWeek,
              tollCents: 0,
              status: "SUBMITTED",
              category: "OPEN",
              sex: "M",
            },
          })
        ).id,
        college: "PUBLIC",
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        status: "OPEN",
        boardEntryIds: [drawn.id],
        lo: 0,
        hi: 0,
      },
    });
    expect(await placeOnStack(judge.id, placed.id, 1, [])).toBe("early");
    rememberWatch(store, { userId: judge.id, ballotId: placed.id, entryId: placed.entryId, secret, now: servedAt });
    rememberWatch(store, { userId: judge.id, ballotId: ballot.id, entryId: drawn.id, secret, now: servedAt });
    rememberWatch(store, { userId: judge.id, ballotId: seat.id, entryId: second.id, secret, now: servedAt });
    const stackBefore = await prisma.ballot.findMany({
      where: { userId: judge.id, status: "SEALED" },
      orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
      select: { id: true, sealedAt: true },
    });
    expect(await placeOnStack(judge.id, placed.id, 1, store.getAll(), servedAt + 20_000)).toBe("sealed");
    // Speed PR-3: one UPDATE re-ranks the list. The new wave is #1 and SEALED with a sealedAt;
    // the earlier ones move down one place, keep their order and keep their own sealedAt.
    const stackAfter = await prisma.ballot.findMany({
      where: { userId: judge.id, status: "SEALED" },
      orderBy: { place: "asc" },
      select: { id: true, place: true, sealedAt: true },
    });
    expect(stackAfter.map((row) => row.id)).toEqual([placed.id, ...stackBefore.map((row) => row.id)]);
    expect(stackAfter.map((row) => row.place)).toEqual(stackAfter.map((_, index) => index + 1));
    expect(stackAfter[0]!.sealedAt).not.toBeNull();
    expect(stackAfter.slice(1).map((row) => row.sealedAt?.getTime())).toEqual(stackBefore.map((row) => row.sealedAt?.getTime()));

    // GD-45 A1: a retry after the answer was lost. The seal is already recorded.
    const before = await prisma.ballot.findMany({
      where: { userId: judge.id },
      orderBy: { id: "asc" },
      select: { id: true, status: true, place: true, sealedAt: true },
    });
    expect(await placeOnStack(judge.id, placed.id, 1, store.getAll(), servedAt + 40_000)).toBe("sealed");
    expect(await placeOnStack(judge.id, placed.id, 1, [])).toBe("sealed"); // even with no watch cookies
    const after = await prisma.ballot.findMany({
      where: { userId: judge.id },
      orderBy: { id: "asc" },
      select: { id: true, status: true, place: true, sealedAt: true },
    });
    expect(after).toEqual(before); // no duplicate, no shifted places, same sealedAt
    expect(await prisma.ballot.count({ where: { userId: judge.id, status: "SEALED", place: 1 } })).toBe(1);
    // A different place for a sealed ballot, or a ballot that is not this judge's, is still refused.
    expect(await placeOnStack(judge.id, placed.id, 2, store.getAll(), servedAt + 40_000)).toBe("rejected");
    expect(await placeOnStack(drawnAthlete.id, placed.id, 1, store.getAll(), servedAt + 40_000)).toBe("rejected");
  });
});
