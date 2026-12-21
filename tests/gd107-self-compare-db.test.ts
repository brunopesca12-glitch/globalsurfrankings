import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { loadJudgeStack, placeOnStack, undoStackPlacement } from "@/lib/judge-queue";
import { rememberWatch, watchSecret, type WatchJar } from "@/lib/judge-watch";
import { comparableStack, deskPhase } from "@/lib/desktop-ux";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `gd107-${Date.now()}`;
const NOW = "2026-12-18T15:00:00.000Z";
const NOW_MS = Date.parse(NOW);
const WEEK = { isoYear: 2026, isoWeek: 51 };

describe.skipIf(!local)("judge stack never lists the wave being placed", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  let seasonId = "";
  let themeId = "";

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
  });

  afterEach(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  async function person(name: string, sex: "M" | "W") {
    return prisma!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: hashSync("gd107-test-only", 4),
        role: "ATHLETE",
        collegeOverride: "PUBLIC",
        judgeOnboardedAt: new Date(NOW),
        birthDate: new Date("1994-04-04"),
        athlete: {
          create: {
            displayName: name,
            slug: `${prefix}-${name}`,
            sex,
            birthDate: new Date("1994-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
  }

  async function wave(athleteId: string) {
    return prisma!.entry.create({
      data: {
        athleteId,
        themeId,
        seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/gd107/${athleteId}`,
        isoYear: WEEK.isoYear,
        isoWeek: WEEK.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
  }

  function watches() {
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
    return store;
  }

  async function sealedList(judgeId: string, tag: string) {
    const athletes = await Promise.all([person(`${tag}-s1`, "M"), person(`${tag}-s2`, "M"), person(`${tag}-s3`, "M")]);
    const entries = [];
    for (const athlete of athletes) entries.push(await wave(athlete.athlete!.id));
    const ballots = [];
    for (let index = 0; index < entries.length; index += 1) {
      ballots.push(
        await prisma!.ballot.create({
          data: {
            userId: judgeId,
            entryId: entries[index]!.id,
            college: "PUBLIC",
            isoYear: WEEK.isoYear,
            isoWeek: WEEK.isoWeek,
            status: "SEALED",
            place: index + 1,
            sealedAt: new Date(`2026-12-18T14:0${index}:00.000Z`),
            hi: 0,
          },
        }),
      );
    }
    return { entries, ballots };
  }

  async function placeIncoming(judgeId: string, incomingBallotId: string, incomingEntryId: string, neighbors: { ballotId: string; entryId: string }[], place: number) {
    const store = watches();
    const secret = watchSecret();
    // placeOnStack defaults to Date.now(); keep the seal inside the frozen 2026-W51 clock.
    const servedAt = NOW_MS - 20_000;
    rememberWatch(store, { userId: judgeId, ballotId: incomingBallotId, entryId: incomingEntryId, secret, now: servedAt });
    for (const neighbor of neighbors) {
      rememberWatch(store, { userId: judgeId, ballotId: neighbor.ballotId, entryId: neighbor.entryId, secret, now: servedAt });
    }
    return placeOnStack(judgeId, incomingBallotId, place, store.getAll(), NOW_MS);
  }

  it("keeps the just-placed wave off its own stack at the top, middle, and bottom, including after undo", async () => {
    if (!prisma) return;
    const judge = await person("judge", "W");

    for (const place of [1, 2, 4] as const) {
      const { entries, ballots } = await sealedList(judge.id, `p${place}`);
      const incomingAthlete = await person(`in-${place}`, "M");
      const incoming = await wave(incomingAthlete.athlete!.id);
      const open = await prisma.ballot.create({
        data: {
          userId: judge.id,
          entryId: incoming.id,
          college: "PUBLIC",
          isoYear: WEEK.isoYear,
          isoWeek: WEEK.isoWeek,
          status: "OPEN",
          boardEntryIds: entries.map((row) => row.id),
          lo: 0,
          hi: entries.length,
        },
      });

      const before = await loadJudgeStack(judge.id, open.id);
      expect(before?.tiles.map((tile) => tile.entryId)).toEqual(entries.map((row) => row.id));
      expect(before?.tiles.some((tile) => tile.entryId === incoming.id)).toBe(false);

      const neighbors =
        place === 1
          ? [{ ballotId: ballots[0]!.id, entryId: entries[0]!.id }]
          : place === 4
            ? [{ ballotId: ballots[2]!.id, entryId: entries[2]!.id }]
            : [
                { ballotId: ballots[0]!.id, entryId: entries[0]!.id },
                { ballotId: ballots[1]!.id, entryId: entries[1]!.id },
              ];
      expect(await placeIncoming(judge.id, open.id, incoming.id, neighbors, place)).toBe("sealed");

      const afterSeal = await loadJudgeStack(judge.id, open.id);
      expect(afterSeal?.status).toBe("SEALED");
      expect(afterSeal?.place).toBe(place);
      expect(afterSeal?.entryId).toBe(incoming.id);
      expect(afterSeal?.tiles.map((tile) => tile.entryId)).not.toContain(incoming.id);
      const stale = [...(afterSeal?.tiles ?? []).map((tile) => ({ id: tile.entryId })), { id: incoming.id }];
      const filtered = comparableStack(stale, incoming.id);
      const phase = deskPhase(filtered, Math.min(place, filtered.length + 1), {}, incoming.id);
      if (phase?.kind === "watch") expect(phase.neighborId).not.toBe(incoming.id);

      // placeOnStack stamps sealedAt with the wall clock, so undo must use that same judging week.
      expect(await undoStackPlacement(judge.id, open.id, new Date())).toBe("undone");
      const afterUndo = await loadJudgeStack(judge.id, open.id);
      expect(afterUndo?.status).toBe("OPEN");
      expect(afterUndo?.tiles.map((tile) => tile.entryId)).toEqual(entries.map((row) => row.id));
      expect(afterUndo?.tiles.some((tile) => tile.entryId === incoming.id)).toBe(false);
      const undoPhase = deskPhase(
        (afterUndo?.tiles ?? []).map((tile) => ({ id: tile.entryId })),
        place,
        {},
        incoming.id,
      );
      expect(undoPhase?.kind).toBe("watch");
      if (undoPhase?.kind === "watch") expect(undoPhase.neighborId).not.toBe(incoming.id);

      await prisma.ballot.deleteMany({ where: { userId: judge.id } });
    }
  });

  it("still walks after an inconsistent slot using only the other waves", async () => {
    if (!prisma) return;
    const judge = await person("walker", "W");
    const { entries } = await sealedList(judge.id, "walk");
    const incomingAthlete = await person("walk-in", "M");
    const incoming = await wave(incomingAthlete.athlete!.id);
    const open = await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: incoming.id,
        college: "PUBLIC",
        isoYear: WEEK.isoYear,
        isoWeek: WEEK.isoWeek,
        status: "OPEN",
        boardEntryIds: entries.map((row) => row.id),
        lo: 0,
        hi: entries.length,
      },
    });
    const stack = await loadJudgeStack(judge.id, open.id);
    const ids = (stack?.tiles ?? []).map((tile) => ({ id: tile.entryId }));
    const disagree = deskPhase(ids, 2, { [ids[0]!.id]: "neighbor", [ids[1]!.id]: "neighbor" }, incoming.id);
    expect(disagree).toMatchObject({ kind: "disagree", implied: 3 });
    const next = deskPhase(ids, 3, { [ids[0]!.id]: "neighbor", [ids[1]!.id]: "neighbor" }, incoming.id);
    expect(next).toMatchObject({ kind: "watch", neighborId: ids[2]!.id });
    if (next?.kind === "watch") expect(next.neighborId).not.toBe(incoming.id);
  });
});
