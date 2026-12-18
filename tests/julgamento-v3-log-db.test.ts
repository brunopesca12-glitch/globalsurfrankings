import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { canonicalize } from "@/lib/public-log/jcs";
import { logBallotVersion } from "@/lib/public-log/ballot-events";
import { canonicalBallotItem } from "@/lib/pair-answers";
import { poolRideTheme, surfer } from "./public-log-fixtures";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `pair-log-${Date.now()}`;

describe.skipIf(!local)("desktop pair answers in the committed ballot", () => {
  beforeAll(() => {
    process.env.GSR_TEST_NOW = "2043-02-10T15:00:00.000Z";
  });
  afterAll(async () => {
    delete process.env.GSR_TEST_NOW;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("leaves a ballot with no pairs in the historical shape, and commits pairs with the placement", async () => {
    const db = prisma!;
    const { season, theme } = await poolRideTheme(db, 2043);
    const judge = await surfer(db, prefix, "judge");
    const athlete = await surfer(db, prefix, "athlete");
    const entry = await db.entry.create({
      data: {
        athleteId: athlete.athlete!.id,
        themeId: theme.id,
        seasonId: season.id,
        environment: "POOL",
        videoUrl: `https://video.gsr.surf/${prefix}/wave`,
        isoYear: 2043,
        isoWeek: 7,
        tollCents: 0,
        status: "SUBMITTED",
        category: "OPEN",
        sex: "M",
      },
    });
    const ballot = await db.ballot.create({
      data: {
        userId: judge.id,
        entryId: entry.id,
        college: "PUBLIC",
        isoYear: 2043,
        isoWeek: 7,
        status: "SEALED",
        hi: 1,
        place: 8,
        sealedAt: new Date("2043-02-10T15:00:00.000Z"),
      },
    });
    const round = { isoYear: 2043, isoWeek: 7, themeId: theme.id, category: "OPEN", sex: "M" };
    await db.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "vote" }));
    const first = await db.ballotVersion.findFirst({ where: { userId: judge.id }, orderBy: { id: "desc" } });
    expect(JSON.parse(first!.ballot).items).toEqual([{ college: "PUBLIC", entry: entry.id, place: 8 }]);
    expect(first!.ballot).toBe(
      canonicalize({
        items: [{ college: "PUBLIC", entry: entry.id, place: 8 }],
        round: { contest: { category: "OPEN", sex: "M", theme: theme.id }, isoWeek: 7, isoYear: 2043 },
      }),
    );

    await db.ballotPairAnswer.createMany({
      data: [
        { ballotId: ballot.id, neighborEntryId: "wave-below", slot: "below", answer: "incoming" },
        { ballotId: ballot.id, neighborEntryId: "wave-above", slot: "above", answer: "neighbor" },
      ],
    });
    await db.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "change" }));
    const second = await db.ballotVersion.findFirst({ where: { userId: judge.id }, orderBy: { id: "desc" } });
    const item = canonicalBallotItem({
      college: "PUBLIC",
      entry: entry.id,
      place: 8,
      pairs: [
        { answer: "neighbor", neighbor: "wave-above", slot: "above" },
        { answer: "incoming", neighbor: "wave-below", slot: "below" },
      ],
    });
    const roundText = canonicalize({ contest: { category: "OPEN", sex: "M", theme: theme.id }, isoWeek: 7, isoYear: 2043 });
    expect(second!.ballot).toBe(`{"items":[${item}],"round":${roundText}}`);
    expect(second!.ballot).toBe(canonicalize(JSON.parse(second!.ballot)));
    const event = await db.publicLogEvent.findFirst({ where: { type: "ballot_commitment" }, orderBy: { id: "desc" } });
    expect(event!.content).not.toContain(entry.id);
    expect(event!.content).not.toContain("wave-above");
    expect(event!.content).not.toContain('"place"');
  });
});