import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  applyBallotComparison,
  ensureWeeklyQueue,
  loadJudgeStack,
  loadRankSession,
  placeOnStackResult,
  readWeeklyQueue,
  saveRankingOrder,
  undoStackPlacement,
  waveLeftJudging,
} from "@/lib/judge-queue";
import { headerJudgeCount } from "@/lib/header-judge-count";
import { rememberWatch, watchSecret, type WatchJar } from "@/lib/judge-watch";
import { judgingDutyForUser, judgingDutyLine } from "@/lib/entry-hold";
import { minorWithoutActiveConsent, sealedStillInJudging } from "@/lib/judgeable";
import { dutyJustCompleted } from "@/lib/place-confirm";

// A judging week of its own (51), so waves from other database tests are never in this draw.
const SUNDAY = new Date("2026-12-20T15:00:00.000Z");
const WEEK = { isoYear: 2026, isoWeek: 51 };
const TODAY = "2026-12-20";

const adult = { birthDate: new Date("1990-04-04"), user: { guardianConsents: [] } };
const minorNoConsent = { birthDate: new Date("2012-06-15"), user: { guardianConsents: [] } };
const minorConsented = { birthDate: new Date("2012-06-15"), user: { guardianConsents: [{ id: "c1" }] } };

describe("minorWithoutActiveConsent", () => {
  it("filters a minor with no active consent and nobody else", () => {
    expect(minorWithoutActiveConsent(minorNoConsent, TODAY)).toBe(true);
    expect(minorWithoutActiveConsent(minorConsented, TODAY)).toBe(false);
    expect(minorWithoutActiveConsent(adult, TODAY)).toBe(false);
    expect(minorWithoutActiveConsent(null, TODAY)).toBe(false);
  });

  it("uses the age on the São Paulo day: 18 starts on the birthday", () => {
    const turns18 = { birthDate: new Date("2008-12-20"), user: { guardianConsents: [] } };
    expect(minorWithoutActiveConsent(turns18, "2026-12-19")).toBe(true);
    expect(minorWithoutActiveConsent(turns18, "2026-12-20")).toBe(false);
  });

  it("treats a row that was erased with its account (no user) as having no consent", () => {
    expect(minorWithoutActiveConsent({ birthDate: new Date("2012-06-15"), user: null }, TODAY)).toBe(true);
  });

  it("sealedStillInJudging keeps adults and consented minors, and drops a revoked or unconsented minor", () => {
    const asRow = (athlete: typeof adult | typeof minorConsented | typeof minorNoConsent) => ({ entry: { athlete } });
    expect(sealedStillInJudging([asRow(adult), asRow(minorConsented), asRow(minorNoConsent)], TODAY).map((row) => row.entry.athlete)).toEqual([
      adult,
      minorConsented,
    ]);
  });
});

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `minor-queue-${Date.now()}`;

describe.skipIf(!local)("judge queue and a minor's guardian consent, local database", () => {
  const previous = process.env.GSR_TEST_NOW;
  let seasonId = "";
  let themeId = "";
  let tubeId = "";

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
    for (const [slug, name, sortOrder] of [
      ["best-tube", "Best Tube", 1],
      ["best-aerial", "Best Aerial", 2],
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
          sortOrder,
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
    themeId = (await prisma.theme.findFirst({ where: { seasonId, slug: "best-aerial" } }))!.id;
  });

  // Every test starts with no other wave in the database, so a judge draws only what it set up.
  afterEach(async () => {
    if (!prisma) return;
    await prisma.guardianConsent.deleteMany({ where: { guardianEmail: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  afterAll(async () => {
    if (previous == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previous;
    if (!prisma) return;
    await prisma.guardianConsent.deleteMany({ where: { guardianEmail: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  async function surfer(name: string, birth: string, opts: { minor?: boolean; consent?: boolean } = {}) {
    const user = await prisma!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: hashSync("minor-queue-test-only", 4),
        role: "ATHLETE",
        judgeOnboardedAt: SUNDAY,
        birthDate: new Date(birth),
        signedUpMinor: opts.minor === true,
        athlete: {
          create: {
            displayName: name,
            slug: `${prefix}-${name}`,
            sex: "M",
            birthDate: new Date(birth),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    if (opts.consent) {
      await prisma!.guardianConsent.create({
        data: {
          userId: user.id,
          guardianEmail: `${prefix}-guardian-${name}@example.com`,
          termsVersion: "test",
          acceptedAt: SUNDAY,
          ipAddress: "unknown",
          userAgent: "test",
          subjectEmailHash: `hash-${name}`,
          signupBand: "13-15",
        },
      });
    }
    return user;
  }

  async function wave(athleteId: string, theme = themeId) {
    return prisma!.entry.create({
      data: {
        athleteId,
        themeId: theme,
        seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/${prefix}/${athleteId}`,
        isoYear: WEEK.isoYear,
        isoWeek: WEEK.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
  }

  async function openFor(userId: string, entryId: string) {
    return prisma!.ballot.findFirst({ where: { userId, entryId, status: "OPEN" } });
  }

  it("never draws a minor's wave that has no active consent, but draws one that has", async () => {
    if (!prisma) return;
    const judge = await surfer("draw-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const consented = await surfer("draw-minor-ok", "2012-06-15", { minor: true, consent: true });
    const unconsented = await surfer("draw-minor-none", "2012-06-15", { minor: true });
    const grown = await surfer("draw-adult", "1991-01-01");
    const okWave = await wave(consented.athlete!.id);
    const noWave = await wave(unconsented.athlete!.id);
    const adultWave = await wave(grown.athlete!.id);

    const session = await ensureWeeklyQueue(judge.id);
    expect(session.ballot).not.toBeNull();
    expect(await openFor(judge.id, okWave.id)).not.toBeNull();
    expect(await openFor(judge.id, adultWave.id)).not.toBeNull();
    expect(await openFor(judge.id, noWave.id)).toBeNull();
  });

  it("takes a wave out of the queue and closes its OPEN ballot when consent is revoked after submit", async () => {
    if (!prisma) return;
    const judge = await surfer("revoke-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("revoke-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const grown = await surfer("revoke-adult", "1991-01-01");
    const adultWave = await wave(grown.athlete!.id);

    const first = await ensureWeeklyQueue(judge.id);
    expect(first.open).toBe(2);
    const minorBallot = await openFor(judge.id, minorWave.id);
    expect(minorBallot).not.toBeNull();

    // The guardian revokes after the wave was submitted and drawn. The entry row is untouched,
    // so this proves the queue itself refuses it, not the revoke action's own cleanup.
    await prisma.guardianConsent.updateMany({
      where: { userId: minor.id, revokedAt: null },
      data: { revokedAt: new Date(SUNDAY.getTime() + 60_000) },
    });
    expect(await prisma.entry.findUnique({ where: { id: minorWave.id } })).not.toBeNull();

    // The read-only view (header, pages) already hides it, before anything is deleted.
    const read = await readWeeklyQueue(judge.id);
    expect(read.open).toBe(1);
    expect(await openFor(judge.id, minorWave.id)).not.toBeNull();

    // The judge's pending ballot cannot be answered. The attempt closes it.
    expect(await applyBallotComparison(judge.id, minorBallot!.id, "better")).toBe("rejected");
    expect(await openFor(judge.id, minorWave.id)).toBeNull();

    // And it is not drawn again.
    const after = await ensureWeeklyQueue(judge.id);
    expect(after.open).toBe(1);
    expect(await prisma.ballot.count({ where: { userId: judge.id, entryId: minorWave.id } })).toBe(0);
    expect(await openFor(judge.id, adultWave.id)).not.toBeNull();
  });

  it("closes the OPEN ballot on the next queue read, without any answer attempt", async () => {
    if (!prisma) return;
    const judge = await surfer("sweep-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("sweep-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);

    await ensureWeeklyQueue(judge.id);
    expect(await openFor(judge.id, minorWave.id)).not.toBeNull();
    await prisma.guardianConsent.updateMany({ where: { userId: minor.id }, data: { revokedAt: SUNDAY } });

    const session = await ensureWeeklyQueue(judge.id);
    expect(await prisma.ballot.count({ where: { userId: judge.id, entryId: minorWave.id } })).toBe(0);
    expect(session.open).toBe(0);
    expect(session.ballot).toBeNull();
  });

  it("keeps a minor's wave out of a ranking list after the consent is revoked", async () => {
    if (!prisma) return;
    const judge = await surfer("rank-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("rank-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const grown = await surfer("rank-adult", "1991-01-01");
    const adultWave = await wave(grown.athlete!.id);

    await ensureWeeklyQueue(judge.id);
    const adultBallot = await openFor(judge.id, adultWave.id);
    const minorBallot = await openFor(judge.id, minorWave.id);
    expect(adultBallot && minorBallot).toBeTruthy();
    const before = await loadRankSession(judge.id, adultBallot!.id);
    expect(before?.cards.some((card) => card.src.endsWith(minorWave.id))).toBe(true);

    await prisma.guardianConsent.updateMany({ where: { userId: minor.id }, data: { revokedAt: SUNDAY } });
    const after = await loadRankSession(judge.id, adultBallot!.id);
    expect(after?.cards.some((card) => card.src.endsWith(minorWave.id))).toBe(false);
    expect(after?.cards.some((card) => card.src.endsWith(adultWave.id))).toBe(true);
  });

  it("leaves a SEALED ballot alone: only OPEN ballots are closed", async () => {
    if (!prisma) return;
    const judge = await surfer("sealed-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("sealed-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);

    await ensureWeeklyQueue(judge.id);
    const ballot = (await openFor(judge.id, minorWave.id))!;
    await prisma.ballot.update({ where: { id: ballot.id }, data: { status: "SEALED", place: 1, sealedAt: SUNDAY } });
    await prisma.guardianConsent.updateMany({ where: { userId: minor.id }, data: { revokedAt: SUNDAY } });

    await ensureWeeklyQueue(judge.id);
    const kept = await prisma.ballot.findUnique({ where: { id: ballot.id } });
    expect(kept?.status).toBe("SEALED");
  });
  async function seal(ballotId: string, place: number) {
    await prisma!.ballot.update({ where: { id: ballotId }, data: { status: "SEALED", place, sealedAt: SUNDAY } });
  }

  async function revoke(userId: string) {
    await prisma!.guardianConsent.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(SUNDAY.getTime() + 60_000) },
    });
  }

  it("S1: refuses to reopen a SEALED placement on a revoked minor's wave, and keeps the SEALED ballot", async () => {
    if (!prisma) return;
    const judge = await surfer("undo-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("undo-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    await ensureWeeklyQueue(judge.id);
    const ballot = (await openFor(judge.id, minorWave.id))!;
    await seal(ballot.id, 1);

    // Control: with the consent active the same undo is accepted (so the refusal below is the filter).
    expect(await undoStackPlacement(judge.id, ballot.id)).toBe("undone");
    expect((await prisma.ballot.findUnique({ where: { id: ballot.id } }))?.status).toBe("OPEN");
    await seal(ballot.id, 1);

    await revoke(minor.id);
    expect(await undoStackPlacement(judge.id, ballot.id)).toBe("rejected");
    const kept = await prisma.ballot.findUnique({ where: { id: ballot.id } });
    expect(kept?.status).toBe("SEALED");
    expect(kept?.place).toBe(1);
    expect(kept?.reversalCount).toBe(1);

    // The next queue read does not delete it either, because it was never reopened.
    await ensureWeeklyQueue(judge.id);
    expect((await prisma.ballot.findUnique({ where: { id: ballot.id } }))?.status).toBe("SEALED");
  });

  it("S2: the header count drops the revoked minor's wave at once and matches the desk", async () => {
    if (!prisma) return;
    const judge = await surfer("header-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("header-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const grown = await surfer("header-adult", "1991-01-01");
    const adultWave = await wave(grown.athlete!.id);
    // Turned 18 today: no longer a minor, counted even though they signed up as one and have no consent row.
    const former = await surfer("header-former", "2008-12-20", { minor: true });
    const formerWave = await wave(former.athlete!.id);

    await ensureWeeklyQueue(judge.id);
    expect(await headerJudgeCount(judge.id, SUNDAY)).toBe(3);
    expect((await readWeeklyQueue(judge.id)).open).toBe(3);

    await revoke(minor.id);
    expect(await openFor(judge.id, minorWave.id)).not.toBeNull(); // not swept yet: the header must not wait for the sweep
    expect(await headerJudgeCount(judge.id, SUNDAY)).toBe(2);
    expect((await readWeeklyQueue(judge.id)).open).toBe(2);
    expect(await openFor(judge.id, adultWave.id)).not.toBeNull();
    expect(await openFor(judge.id, formerWave.id)).not.toBeNull();

    // A minor who never had a consent is not counted either, even with a ballot forced onto the judge.
    const bare = await surfer("header-bare", "2012-06-15", { minor: true });
    const bareWave = await wave(bare.athlete!.id);
    await prisma.ballot.create({
      data: {
        userId: judge.id,
        entryId: bareWave.id,
        college: "RANKED",
        isoYear: WEEK.isoYear,
        isoWeek: WEEK.isoWeek,
        boardEntryIds: [],
        lo: 0,
        hi: 0,
      },
    });
    expect(await headerJudgeCount(judge.id, SUNDAY)).toBe(2);
  });

  it("S3: a revoked minor's wave leaves the ranking list and the stack, OPEN and SEALED, and no ballot is deleted", async () => {
    if (!prisma) return;
    const judge = await surfer("hide-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("hide-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const adults = await Promise.all(["a", "b", "c"].map((n) => surfer(`hide-adult-${n}`, "1991-01-01")));
    const adultWaves = await Promise.all(adults.map((person) => wave(person.athlete!.id)));

    await ensureWeeklyQueue(judge.id);
    const minorBallot = (await openFor(judge.id, minorWave.id))!;
    const sealedAdult = (await openFor(judge.id, adultWaves[0]!.id))!;
    const anchor = (await openFor(judge.id, adultWaves[1]!.id))!;
    await seal(minorBallot.id, 1);
    await seal(sealedAdult.id, 2);

    const before = await loadRankSession(judge.id, anchor.id);
    expect(before?.cards.some((card) => card.src.endsWith(minorWave.id))).toBe(true);
    expect((await loadJudgeStack(judge.id, anchor.id))?.tiles.map((tile) => tile.entryId)).toContain(minorWave.id);

    await revoke(minor.id);
    const after = await loadRankSession(judge.id, anchor.id);
    expect(after?.cards.some((card) => card.src.endsWith(minorWave.id))).toBe(false);
    expect(after?.cards.some((card) => card.src.endsWith(adultWaves[0]!.id))).toBe(true);
    expect(after?.already).toBe(1);
    const stack = await loadJudgeStack(judge.id, anchor.id);
    expect(stack?.tiles.map((tile) => tile.entryId)).toEqual([adultWaves[0]!.id]);

    // Hidden, not deleted.
    expect((await prisma.ballot.findUnique({ where: { id: minorBallot.id } }))?.status).toBe("SEALED");

    // A ranking save that names the hidden SEALED ballot is refused and changes nothing.
    const jar = new Map<string, string>();
    const watchJar: WatchJar = {
      get: (name) => (jar.has(name) ? { value: jar.get(name)! } : undefined),
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      set: (name, value) => {
        if (!value) jar.delete(name);
        else jar.set(name, value);
      },
    };
    const servedAt = SUNDAY.getTime() - 20_000;
    for (const row of [sealedAdult, anchor]) {
      rememberWatch(watchJar, { userId: judge.id, ballotId: row.id, entryId: row.entryId, secret: watchSecret(), now: servedAt });
    }
    const order = [`b:${minorBallot.id}`, `b:${sealedAdult.id}`, `b:${anchor.id}`].join(",");
    expect(await saveRankingOrder(judge.id, anchor.id, order, watchJar.getAll(), SUNDAY.getTime())).toBe("rejected");
    const untouched = await prisma.ballot.findUnique({ where: { id: minorBallot.id } });
    expect(untouched?.status).toBe("SEALED");
    expect(untouched?.place).toBe(1);
  });

  it("P1: after a sealed minor leaves the stack, Confirm of the next adult only requires watching the visible neighbours", async () => {
    if (!prisma) return;
    const judge = await surfer("neighbor-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("neighbor-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const adults = await Promise.all(["a", "b", "c"].map((n) => surfer(`neighbor-adult-${n}`, "1991-01-01")));
    const adultWaves = await Promise.all(adults.map((person) => wave(person.athlete!.id)));

    await ensureWeeklyQueue(judge.id);
    const minorBallot = (await openFor(judge.id, minorWave.id))!;
    const adultBallot = (await openFor(judge.id, adultWaves[0]!.id))!;
    // Trainee's case: the judge sealed the minor first, then consent was revoked.
    await seal(minorBallot.id, 1);
    await revoke(minor.id);
    expect((await loadJudgeStack(judge.id, adultBallot.id))?.tiles).toEqual([]);

    const jar = new Map<string, string>();
    const watchJar: WatchJar = {
      get: (name) => (jar.has(name) ? { value: jar.get(name)! } : undefined),
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      set: (name, value) => {
        if (!value) jar.delete(name);
        else jar.set(name, value);
      },
    };
    // The hidden neighbour's media is 404, so only the adult clip was served, for ≥10 s.
    rememberWatch(watchJar, {
      userId: judge.id,
      ballotId: adultBallot.id,
      entryId: adultBallot.entryId,
      secret: watchSecret(),
      now: SUNDAY.getTime() - 12_000,
    });
    expect(await placeOnStackResult(judge.id, adultBallot.id, 1, watchJar.getAll(), SUNDAY.getTime())).toEqual({
      outcome: "sealed",
    });
    const placed = await prisma.ballot.findUnique({ where: { id: adultBallot.id } });
    expect(placed?.status).toBe("SEALED");
    expect(placed?.place).toBe(1);
    const hidden = await prisma.ballot.findUnique({ where: { id: minorBallot.id } });
    expect(hidden?.status).toBe("SEALED");
    expect(hidden?.place).toBe(2);
  });

  it("S4: 2 visible SEALED adults plus a hidden SEALED revoked minor count as 2 of 3, and a third adult can still be placed", async () => {
    if (!prisma) return;
    // Pool waves exist before this judge's own wave, so the hold is not waived at submit time.
    const minor = await surfer("quota-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    const adults = await Promise.all(["a", "b", "c"].map((n) => surfer(`quota-adult-${n}`, "1991-01-01")));
    const adultWaves = await Promise.all(adults.map((person) => wave(person.athlete!.id)));
    const judge = await surfer("quota-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);

    await ensureWeeklyQueue(judge.id);
    const minorBallot = (await openFor(judge.id, minorWave.id))!;
    const first = (await openFor(judge.id, adultWaves[0]!.id))!;
    const second = (await openFor(judge.id, adultWaves[1]!.id))!;
    const third = (await openFor(judge.id, adultWaves[2]!.id))!;
    await seal(minorBallot.id, 1);
    await seal(first.id, 2);
    await seal(second.id, 3);
    await revoke(minor.id);

    const session = await readWeeklyQueue(judge.id);
    expect(session.sealed).toBe(2);
    expect(session.dutyRemaining).toBe(1);
    expect(session.dutyWaived).toBe(false);
    const duty = await judgingDutyForUser(prisma, judge.id);
    expect(duty).toEqual({ remaining: 1, waived: false });
    expect(
      judgingDutyLine(
        { remaining: session.dutyRemaining, waived: session.dutyWaived, hasWave: true, sealed: session.sealed },
        "en",
      ),
    ).toBe("2 of 3");
    expect(
      dutyJustCompleted({
        sealedThisWeek: session.sealed,
        remaining: session.dutyRemaining,
        waived: session.dutyWaived,
        hasWave: true,
      }),
    ).toBe(false);

    const jar = new Map<string, string>();
    const watchJar: WatchJar = {
      get: (name) => (jar.has(name) ? { value: jar.get(name)! } : undefined),
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      set: (name, value) => {
        if (!value) jar.delete(name);
        else jar.set(name, value);
      },
    };
    const servedAt = SUNDAY.getTime() - 12_000;
    for (const row of [first, second, third]) {
      rememberWatch(watchJar, {
        userId: judge.id,
        ballotId: row.id,
        entryId: row.entryId,
        secret: watchSecret(),
        now: servedAt,
      });
    }
    expect(await placeOnStackResult(judge.id, third.id, 3, watchJar.getAll(), SUNDAY.getTime())).toEqual({
      outcome: "sealed",
    });
    const placed = await prisma.ballot.findUnique({ where: { id: third.id } });
    expect(placed?.status).toBe("SEALED");
    const after = await readWeeklyQueue(judge.id);
    expect(after.sealed).toBe(3);
    const hidden = await prisma.ballot.findUnique({ where: { id: minorBallot.id } });
    expect(hidden?.status).toBe("SEALED");
  });

  it("waveLeftJudging tells a revoked wave and a missing ballot from a live one", async () => {
    if (!prisma) return;
    const judge = await surfer("left-judge", "1990-04-04");
    await wave(judge.athlete!.id, tubeId);
    const minor = await surfer("left-minor", "2012-06-15", { minor: true, consent: true });
    const minorWave = await wave(minor.athlete!.id);
    await ensureWeeklyQueue(judge.id);
    const ballot = (await openFor(judge.id, minorWave.id))!;
    expect(await waveLeftJudging(judge.id, ballot.id)).toBe(false);
    await revoke(minor.id);
    expect(await waveLeftJudging(judge.id, ballot.id)).toBe(true);
    expect(await waveLeftJudging(judge.id, "no-such-ballot")).toBe(true);
  });
});
