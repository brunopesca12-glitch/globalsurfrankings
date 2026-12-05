import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { ensureWeeklyQueue, applyBallotComparison, loadRankSession, readWeeklyQueue } from "@/lib/judge-queue";
import { minorWithoutActiveConsent } from "@/lib/judgeable";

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
});
