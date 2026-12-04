import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  judgingDutyForUser,
  judgingDutyLine,
  judgingHoldByEntry,
  loadHeldSubmissionIds,
  NO_WAVES_RELEASED,
} from "@/lib/entry-hold";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { isoWeek } from "@/lib/iso-week";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `empty-queue-${Date.now()}`;
const password = hashSync("judge-empty-queue-test-only", 4);

async function ensureSeason() {
  if (!prisma) return null;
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
  for (const [slug, name, sortOrder] of [
    ["best-tube", "Best Tube", 1],
    ["best-aerial", "Best Aerial", 2],
  ] as const) {
    await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug } },
      update: {},
      create: {
        seasonId: season.id,
        slug,
        name,
        namePt: name,
        finaleOn: new Date("2027-10-31"),
        sortOrder,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: slug !== "best-tube",
        poolOnly: false,
      },
    });
  }
  return season;
}

describe.skipIf(!local)("empty judging queue", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  let seasonId = "";
  let tubeId = "";
  let aerialId = "";

  beforeAll(async () => {
    process.env.GSR_TEST_NOW = "2026-12-02T15:00:00.000Z";
    const season = await ensureSeason();
    await prisma?.user.deleteMany({ where: { email: { startsWith: "empty-queue-" } } });
    seasonId = season?.id ?? "";
    if (!prisma || !seasonId) return;
    tubeId = (await prisma.theme.findFirst({ where: { seasonId, slug: "best-tube" } }))!.id;
    aerialId = (await prisma.theme.findFirst({ where: { seasonId, slug: "best-aerial" } }))!.id;
  });

  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  async function surfer(name: string) {
    return prisma!.user.create({
      data: {
        email: `${prefix}-${name}@example.com`,
        name,
        passwordHash: password,
        role: "ATHLETE",
        judgeOnboardedAt: new Date("2026-12-02T15:00:00.000Z"),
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

  async function wave(
    athleteId: string,
    themeId: string,
    sex: "M" | "W" = "M",
    category: "OPEN" | "MASTERS_40" = "OPEN",
    createdAt?: Date,
  ) {
    const week = isoWeek(new Date("2026-12-02T15:00:00.000Z"));
    return prisma!.entry.create({
      data: {
        athleteId,
        themeId,
        seasonId,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/empty/${athleteId}-${themeId}-${category}-${sex}-${createdAt?.getTime() ?? ""}`,
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        tollCents: 0,
        status: "SUBMITTED",
        category,
        sex,
        ...(createdAt ? { createdAt } : {}),
      },
    });
  }

  async function clearSurf() {
    await prisma!.user.deleteMany({ where: { email: { startsWith: prefix } } });
  }

  it("releases three surfers stuck in one contest, then offers another modality", async () => {
    if (!prisma) return;

    const solo = await surfer("solo");
    const soloWave = await wave(solo.athlete!.id, tubeId);
    const soloDuty = await judgingDutyForUser(prisma, solo.id);
    const soloQueue = await ensureWeeklyQueue(solo.id);
    expect(soloDuty).toEqual({ remaining: 0, waived: true });
    expect(soloQueue.dutyWaived).toBe(true);
    expect(soloQueue.dutyRemaining).toBe(0);
    expect(soloQueue.pending).toBe(0);
    expect(soloQueue.ballot).toBeNull();
    expect((await loadHeldSubmissionIds(prisma, [solo.id])).has(soloWave.id)).toBe(false);
    expect(judgingDutyLine(soloDuty, "en")).toBe(NO_WAVES_RELEASED.en);
    expect(judgingDutyLine(soloDuty, "pt")).toBe(NO_WAVES_RELEASED.pt);
    await clearSurf();

    const [ana, bia, caio] = await Promise.all([surfer("ana"), surfer("bia"), surfer("caio")]);
    const tube = await Promise.all([
      wave(ana.athlete!.id, tubeId),
      wave(bia.athlete!.id, tubeId),
      wave(caio.athlete!.id, tubeId),
    ]);
    for (const person of [ana, bia, caio]) {
      const duty = await judgingDutyForUser(prisma, person.id);
      const queue = await ensureWeeklyQueue(person.id);
      expect(duty.waived).toBe(true);
      expect(queue.ballot).toBeNull();
      expect(queue.pending).toBe(0);
      expect(judgingDutyLine(duty, "en")).toBe(NO_WAVES_RELEASED.en);
      expect(judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived }, "pt")).toBe(
        NO_WAVES_RELEASED.pt,
      );
    }
    const heldSame = await loadHeldSubmissionIds(prisma, [ana.id, bia.id, caio.id]);
    for (const entry of tube) expect(heldSame.has(entry.id)).toBe(false);

    const davi = await surfer("davi");
    const aerial = await wave(davi.athlete!.id, aerialId);
    const outsider = await surfer("outsider");
    await prisma.ballot.create({
      data: {
        userId: outsider.id,
        entryId: aerial.id,
        college: "ATHLETES",
        isoYear: 2026,
        isoWeek: 49,
        status: "SEALED",
        hi: 0,
        place: 1,
        sealedAt: new Date("2026-12-02T15:00:00.000Z"),
      },
    });

    for (const person of [ana, bia, caio]) {
      const duty = await judgingDutyForUser(prisma, person.id);
      const queue = await ensureWeeklyQueue(person.id);
      expect(duty).toEqual({ remaining: 0, waived: false });
      expect(queue.dutyRemaining).toBe(0);
      expect(queue.dutyWaived).toBe(false);
      expect(queue.pending).toBe(queue.open);
      expect(queue.ballot).not.toBeNull();
      const drawn = await prisma.ballot.findFirst({
        where: { id: queue.ballot!.id },
        select: { entryId: true },
      });
      expect(drawn?.entryId).toBe(aerial.id);
      expect(judgingDutyLine(duty, "en")).toBe("Your duty is current. Your entries are eligible for Monday.");
    }
    const heldCross = await loadHeldSubmissionIds(prisma, [ana.id, bia.id, caio.id]);
    for (const entry of tube) expect(heldCross.has(entry.id)).toBe(false);
    expect(heldCross.has(aerial.id)).toBe(false);

    const daviQueue = await ensureWeeklyQueue(davi.id);
    expect(daviQueue.dutyWaived).toBe(false);
    expect(daviQueue.dutyRemaining).toBe(3);
    expect(daviQueue.pending).toBe(3);
    const daviDrawn = await prisma.ballot.findMany({
      where: { userId: davi.id, status: "OPEN" },
      select: { entryId: true },
    });
    expect(new Set(daviDrawn.map((row) => row.entryId))).toEqual(new Set(tube.map((entry) => entry.id)));
  });

  it("keeps both waves held when the surfer enters the only judgeable modality", async () => {
    if (!prisma) return;
    await clearSurf();

    const other = await surfer("other");
    const only = await wave(other.athlete!.id, aerialId, "M", "OPEN", new Date("2026-12-02T12:00:00.000Z"));
    const heldAccount = await surfer("held");
    const first = await wave(heldAccount.athlete!.id, tubeId, "M", "OPEN", new Date("2026-12-02T13:00:00.000Z"));
    const before = await judgingHoldByEntry(prisma, heldAccount.id);
    expect(before.get(first.id)).toEqual({ held: true, remaining: 1, waived: false });

    const second = await wave(heldAccount.athlete!.id, aerialId, "M", "OPEN", new Date("2026-12-02T14:00:00.000Z"));
    const after = await judgingHoldByEntry(prisma, heldAccount.id);
    expect(after.get(first.id)).toEqual({ held: true, remaining: 1, waived: false });
    expect(after.get(second.id)).toEqual({ held: true, remaining: 1, waived: false });

    const heldIds = await loadHeldSubmissionIds(prisma, [heldAccount.id]);
    expect(heldIds.has(first.id)).toBe(true);
    expect(heldIds.has(second.id)).toBe(true);
    expect(heldIds.has(only.id)).toBe(false);

    const duty = await judgingDutyForUser(prisma, heldAccount.id);
    expect(duty).toEqual({ remaining: 1, waived: false });
    const queue = await ensureWeeklyQueue(heldAccount.id);
    expect(queue.dutyWaived).toBe(false);
    expect(queue.dutyRemaining).toBe(1);
    expect(queue.ballot).toBeNull();
  });

  it("counts a sealed judgment whose sealedAt is null", async () => {
    if (!prisma) return;
    await clearSurf();

    const early = await surfer("null-seal-early");
    const laterA = await surfer("null-seal-later-a");
    const laterB = await surfer("null-seal-later-b");
    const account = await surfer("null-seal-account");
    const judged = await wave(early.athlete!.id, aerialId, "M", "OPEN", new Date("2026-12-02T10:00:00.000Z"));
    const own = await wave(account.athlete!.id, tubeId, "M", "OPEN", new Date("2026-12-02T12:00:00.000Z"));
    await wave(laterA.athlete!.id, aerialId, "M", "OPEN", new Date("2026-12-02T14:00:00.000Z"));
    await wave(laterB.athlete!.id, aerialId, "M", "OPEN", new Date("2026-12-02T16:00:00.000Z"));
    const week = isoWeek(new Date("2026-12-02T15:00:00.000Z"));
    const ballot = await prisma.ballot.create({
      data: {
        userId: account.id,
        entryId: judged.id,
        college: "ATHLETES",
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        status: "SEALED",
        hi: 0,
        place: 1,
        sealedAt: null,
      },
    });

    const released = await judgingHoldByEntry(prisma, account.id);
    expect(released.get(own.id)).toEqual({ held: false, remaining: 0, waived: false });

    await prisma.ballot.update({
      where: { id: ballot.id },
      data: { sealedAt: new Date("2026-12-02T18:00:00.000Z") },
    });
    const datedAfter = await judgingHoldByEntry(prisma, account.id);
    expect(datedAfter.get(own.id)).toEqual({ held: true, remaining: 2, waived: false });
  });
});
