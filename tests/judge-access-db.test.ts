import { afterAll, describe, expect, it } from "vitest";
import { GET } from "@/app/api/cron/purge-judge-access/route";
import { prisma } from "@/lib/db";
import { eraseAccount } from "@/lib/erasure";
import { hashBackfillPatch, judgeAccessPseudonyms } from "@/lib/judge-access-hmac";
import { judgeAccessPurgeAfter } from "@/lib/judge-access-policy";
import { recordJudgeMinorAccess } from "@/lib/record-judge-access";

const databaseUrl = process.env.DATABASE_URL ?? "";
const useDatabase = /localhost|127\.0\.0\.1/.test(databaseUrl);
if (process.env.CI && !useDatabase) {
  throw new Error("CI integration tests need Postgres at localhost.");
}

describe.skipIf(!useDatabase)("judge access log in Postgres", () => {
  const stamp = `${Date.now()}`;
  const ids: { judgeId?: string; surferId?: string; seasonId?: string; entryId?: string; logIds: string[] } = { logIds: [] };

  afterAll(async () => {
    if (ids.logIds.length > 0) {
      await prisma.judgeMinorVideoAccess.deleteMany({ where: { id: { in: ids.logIds } } });
    }
    if (ids.entryId) await prisma.entry.deleteMany({ where: { id: ids.entryId } });
    if (ids.seasonId) await prisma.season.deleteMany({ where: { id: ids.seasonId } });
    if (ids.judgeId) await prisma.user.deleteMany({ where: { id: ids.judgeId } });
    if (ids.surferId) await prisma.user.deleteMany({ where: { id: ids.surferId } });
    await prisma.$disconnect();
  });

  it("keeps a minimized hashed row when the judge and the entry are deleted", async () => {
    const judge = await prisma.user.create({
      data: { email: `judge-${stamp}@test.local`, passwordHash: "x", name: "Judge" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `surfer-${stamp}@test.local`,
        passwordHash: "x",
        name: "Surfer",
        athlete: {
          create: { displayName: "Surfer", slug: `surfer-${stamp}`, sex: "M", birthDate: new Date("2012-01-01") },
        },
      },
      include: { athlete: true },
    });
    const season = await prisma.season.upsert({
      where: { vintage: 2044 },
      update: {},
      create: {
        vintage: 2044,
        name: "access-test",
        startsOn: new Date("2027-01-01"),
        endsOn: new Date("2027-10-31"),
        ageAsOf: new Date("2027-10-31"),
        themes: {
          create: {
            slug: "best-tube",
            name: "Best Tube",
            namePt: "Melhor Tubo",
            finaleOn: new Date("2027-10-31"),
            sortOrder: 1,
            open: true,
            junior: false,
            masters40: true,
            masters50: false,
            oceanOnly: false,
            poolOnly: false,
          },
        },
      },
      include: { themes: true },
    });
    const entry = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: season.themes[0]!.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: "https://upload.gsr.surf/wave.mp4",
        isoYear: 2027,
        isoWeek: 1,
        tollCents: 0,
        category: "OPEN",
        sex: "M",
      },
    });
    ids.judgeId = judge.id;
    ids.surferId = surfer.id;
    ids.seasonId = season.id;
    ids.entryId = entry.id;
    const hashes = judgeAccessPseudonyms(judge.id, entry.id, "integration-secret");
    const log = await prisma.judgeMinorVideoAccess.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        judgeHash: hashes.judgeHash,
        entryHash: hashes.entryHash,
        purgeAfter: judgeAccessPurgeAfter(new Date()),
      },
    });
    ids.logIds.push(log.id);

    await prisma.user.delete({ where: { id: judge.id } });
    ids.judgeId = undefined;
    const afterJudge = await prisma.judgeMinorVideoAccess.findUnique({ where: { id: log.id } });
    expect(afterJudge?.userId).toBeNull();
    expect(afterJudge?.entryId).toBe(entry.id);
    expect(afterJudge?.judgeHash).toBe(hashes.judgeHash);
    expect(afterJudge?.entryHash).toBe(hashes.entryHash);

    await prisma.entry.delete({ where: { id: entry.id } });
    ids.entryId = undefined;
    const afterEntry = await prisma.judgeMinorVideoAccess.findUnique({ where: { id: log.id } });
    expect(afterEntry?.entryId).toBeNull();
    expect(afterEntry?.userId).toBeNull();
    expect(afterEntry?.judgeHash).toBe(hashes.judgeHash);
    expect(afterEntry?.entryHash).toBe(hashes.entryHash);
  });

  it("removes the entry link when the minor's account is deleted and keeps the judge and the time", async () => {
    const judge = await prisma.user.create({
      data: { email: `minor-del-judge-${stamp}@test.local`, passwordHash: "x", name: "Judge" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `minor-del-surfer-${stamp}@test.local`,
        passwordHash: "x",
        name: "Minor",
        athlete: {
          create: { displayName: "Minor", slug: `minor-del-${stamp}`, sex: "M", birthDate: new Date("2012-06-01") },
        },
      },
      include: { athlete: true },
    });
    const season = await prisma.season.upsert({
      where: { vintage: 2045 },
      update: {},
      create: {
        vintage: 2045,
        name: "minor-delete-test",
        startsOn: new Date("2027-01-01"),
        endsOn: new Date("2027-10-31"),
        ageAsOf: new Date("2027-10-31"),
        themes: {
          create: {
            slug: "best-air",
            name: "Best Air",
            namePt: "Melhor Aéreo",
            finaleOn: new Date("2027-10-31"),
            sortOrder: 1,
            open: true,
            junior: true,
            masters40: false,
            masters50: false,
            oceanOnly: false,
            poolOnly: false,
          },
        },
      },
      include: { themes: true },
    });
    const createdAt = new Date("2026-11-29T12:00:00.000Z");
    const entry = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: season.themes[0]!.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: "https://example.test/wave.mp4",
        isoYear: 2027,
        isoWeek: 3,
        tollCents: 0,
        category: "OPEN",
        sex: "M",
      },
    });
    const hashes = judgeAccessPseudonyms(judge.id, entry.id, "integration-secret");
    const log = await prisma.judgeMinorVideoAccess.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        judgeHash: hashes.judgeHash,
        entryHash: hashes.entryHash,
        createdAt,
        purgeAfter: judgeAccessPurgeAfter(createdAt),
      },
    });
    ids.logIds.push(log.id);

    await eraseAccount(surfer.id);
    const kept = await prisma.judgeMinorVideoAccess.findUnique({ where: { id: log.id } });
    expect(kept?.entryId).toBeNull();
    expect(kept?.userId).toBe(judge.id);
    expect(kept?.entryHash).toBe(hashes.entryHash);
    expect(kept?.judgeHash).toBe(hashes.judgeHash);
    expect(kept?.createdAt.toISOString()).toBe(createdAt.toISOString());

    await prisma.judgeMinorVideoAccess.delete({ where: { id: log.id } });
    ids.logIds = ids.logIds.filter((id) => id !== log.id);
    await prisma.season.delete({ where: { id: season.id } });
    await prisma.user.delete({ where: { id: judge.id } });
  });

  it("writes one row when twenty requests arrive together", async () => {
    const judge = await prisma.user.create({
      data: { email: `dedup-judge-${stamp}@test.local`, passwordHash: "x", name: "Dedup Judge" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `dedup-surfer-${stamp}@test.local`,
        passwordHash: "x",
        name: "Dedup Surfer",
        athlete: {
          create: { displayName: "Dedup", slug: `dedup-${stamp}`, sex: "M", birthDate: new Date("2012-01-01") },
        },
      },
      include: { athlete: true },
    });
    const season = await prisma.season.upsert({
      where: { vintage: 2046 },
      update: {},
      create: {
        vintage: 2046,
        name: "dedup-test",
        startsOn: new Date("2027-01-01"),
        endsOn: new Date("2027-10-31"),
        ageAsOf: new Date("2027-10-31"),
        themes: {
          create: {
            slug: "frontside",
            name: "Frontside",
            namePt: "Linhas de Frontside",
            finaleOn: new Date("2027-10-31"),
            sortOrder: 1,
            open: true,
            junior: false,
            masters40: true,
            masters50: false,
            oceanOnly: false,
            poolOnly: false,
          },
        },
      },
      include: { themes: true },
    });
    const entry = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: season.themes[0]!.id,
        seasonId: season.id,
        environment: "OCEAN",
        videoUrl: "https://example.test/dedup.mp4",
        isoYear: 2027,
        isoWeek: 4,
        tollCents: 0,
        category: "OPEN",
        sex: "M",
      },
    });
    const now = new Date("2026-11-29T16:10:00.000Z");
    const results = await Promise.all(
      Array.from({ length: 20 }, () => recordJudgeMinorAccess(judge.id, entry.id, now)),
    );
    const rows = await prisma.judgeMinorVideoAccess.findMany({ where: { userId: judge.id, entryId: entry.id } });
    expect(rows).toHaveLength(1);
    expect(results.filter((result) => result === "logged")).toHaveLength(1);
    expect(results.every((result) => result === "logged" || result === "deduped")).toBe(true);
    await prisma.judgeMinorVideoAccess.deleteMany({ where: { id: rows[0]!.id } });
    await prisma.entry.delete({ where: { id: entry.id } });
    await prisma.season.delete({ where: { id: season.id } });
    await prisma.user.deleteMany({ where: { id: { in: [judge.id, surfer.id] } } });
  });

  it("refuses the cron without CRON_SECRET and purges only expired rows with it", async () => {
    const judge = await prisma.user.create({
      data: { email: `cron-judge-${stamp}@test.local`, passwordHash: "x", name: "Cron Judge" },
    });
    const surfer = await prisma.user.create({
      data: {
        email: `cron-surfer-${stamp}@test.local`,
        passwordHash: "x",
        name: "Cron Surfer",
        athlete: {
          create: { displayName: "Cron", slug: `cron-${stamp}`, sex: "W", birthDate: new Date("2012-01-01") },
        },
      },
      include: { athlete: true },
    });
    const season = await prisma.season.upsert({
      where: { vintage: 2047 },
      update: {},
      create: {
        vintage: 2047,
        name: "cron-test",
        startsOn: new Date("2027-01-01"),
        endsOn: new Date("2027-10-31"),
        ageAsOf: new Date("2027-10-31"),
        themes: {
          create: {
            slug: "wave-pool",
            name: "Wave Pool",
            namePt: "Wave Pool",
            finaleOn: new Date("2027-10-31"),
            sortOrder: 1,
            open: true,
            junior: false,
            masters40: true,
            masters50: false,
            oceanOnly: false,
            poolOnly: true,
          },
        },
      },
      include: { themes: true },
    });
    const entry = await prisma.entry.create({
      data: {
        athleteId: surfer.athlete!.id,
        themeId: season.themes[0]!.id,
        seasonId: season.id,
        environment: "POOL",
        videoUrl: "https://upload.gsr.surf/wave.mp4",
        isoYear: 2027,
        isoWeek: 2,
        tollCents: 0,
        category: "OPEN",
        sex: "W",
      },
    });
    const hashes = judgeAccessPseudonyms(judge.id, entry.id, "integration-secret");
    const expired = await prisma.judgeMinorVideoAccess.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        judgeHash: hashes.judgeHash,
        entryHash: hashes.entryHash,
        createdAt: new Date("2020-01-01T00:00:00.000Z"),
        purgeAfter: new Date("2025-01-01T00:00:00.000Z"),
      },
    });
    const fresh = await prisma.judgeMinorVideoAccess.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        judgeHash: hashes.judgeHash,
        entryHash: hashes.entryHash,
        purgeAfter: new Date("2032-01-01T00:00:00.000Z"),
      },
    });
    ids.logIds.push(expired.id, fresh.id);

    const previous = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    const denied = await GET(new Request("http://localhost/api/cron/purge-judge-access"));
    expect(denied.status).toBe(401);
    expect(await prisma.judgeMinorVideoAccess.findUnique({ where: { id: expired.id } })).not.toBeNull();

    process.env.CRON_SECRET = "integration-cron-secret";
    const purged = await GET(
      new Request("http://localhost/api/cron/purge-judge-access", {
        headers: { authorization: "Bearer integration-cron-secret" },
      }),
    );
    expect(purged.status).toBe(200);
    expect(await prisma.judgeMinorVideoAccess.findUnique({ where: { id: expired.id } })).toBeNull();
    expect(await prisma.judgeMinorVideoAccess.findUnique({ where: { id: fresh.id } })).not.toBeNull();
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;

    await prisma.judgeMinorVideoAccess.deleteMany({ where: { id: { in: [expired.id, fresh.id] } } });
    ids.logIds = ids.logIds.filter((id) => id !== expired.id && id !== fresh.id);
    await prisma.entry.delete({ where: { id: entry.id } });
    await prisma.season.delete({ where: { id: season.id } });
    await prisma.user.deleteMany({ where: { id: { in: [judge.id, surfer.id] } } });
  });
});

describe("judge access hash backfill", () => {
  it("does nothing without the secret and skips rows that already have hashes", () => {
    expect(hashBackfillPatch({ userId: "j", entryId: "e", judgeHash: null, entryHash: null }, "")).toBeNull();
    expect(hashBackfillPatch({ userId: "j", entryId: "e", judgeHash: null, entryHash: null }, "   ")).toBeNull();
    const first = hashBackfillPatch({ userId: "j", entryId: "e", judgeHash: null, entryHash: null }, "secret");
    expect(first?.judgeHash).toHaveLength(64);
    expect(hashBackfillPatch({ userId: "j", entryId: "e", judgeHash: first!.judgeHash, entryHash: first!.entryHash }, "secret")).toBeNull();
  });
});
