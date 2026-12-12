import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@prisma/client";
import { canonicalize } from "@/lib/public-log/jcs";
import { commitmentOf, logBallotVersion } from "@/lib/public-log/ballot-events";
import { undoStackPlacement } from "@/lib/judge-queue";
import { poolRideTheme, surfer } from "./public-log-fixtures";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient({ log: [{ emit: "event", level: "query" }] }) : null;
const prefix = `ballot-log-${Date.now()}`;

describe.skipIf(!local)("ballot versions in the public log (Pacote nº 4 instr. 1 and 4; ORDEM 12/12 nº 2)", () => {
  const previousNow = process.env.GSR_TEST_NOW;
  beforeAll(() => {
    process.env.GSR_TEST_NOW = "2043-02-10T15:00:00.000Z";
  });
  afterAll(async () => {
    if (previousNow == null) delete process.env.GSR_TEST_NOW;
    else process.env.GSR_TEST_NOW = previousNow;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("a vote logs only a commitment; Undo logs a retraction that replaces it; nothing is removed", async () => {
    const { season, theme } = await poolRideTheme(prisma!, 2043);
    const judge = await surfer(prisma!, prefix, "judge");
    const athlete = await surfer(prisma!, prefix, "athlete");
    const entry = await prisma!.entry.create({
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
    const during = new Date("2043-02-10T15:00:00.000Z");
    const ballot = await prisma!.ballot.create({
      data: { userId: judge.id, entryId: entry.id, college: "PUBLIC", isoYear: 2043, isoWeek: 7, status: "SEALED", hi: 1, place: 1, sealedAt: during },
    });
    const round = { isoYear: 2043, isoWeek: 7, themeId: theme.id, category: "OPEN", sex: "M" };
    const before = await prisma!.publicLogEvent.count();

    const queries: string[] = [];
    prisma!.$on("query" as never, (event: Prisma.QueryEvent) => queries.push(event.query));
    let statements = 0;
    await prisma!.$transaction(async (tx) => {
      const start = queries.length;
      await logBallotVersion(tx, { userId: judge.id, round, action: "vote" });
      statements = queries.length - start;
    });
    expect(statements).toBe(1);

    expect(await undoStackPlacement(judge.id, ballot.id, during)).toBe("undone");

    const events = await prisma!.publicLogEvent.findMany({ where: { type: "ballot_commitment" }, orderBy: { id: "desc" }, take: 2 });
    const [retraction, vote] = events.map((event) => ({ row: event, content: JSON.parse(event.content) }));
    expect(await prisma!.publicLogEvent.count()).toBe(before + 2);
    expect(vote!.content).toMatchObject({ action: "vote", count: 1, replaces: null });
    expect(retraction!.content).toMatchObject({ action: "retraction", count: 0, replaces: vote!.content.commitment });
    for (const { row } of [vote!, retraction!]) {
      expect(row.content).toBe(canonicalize(JSON.parse(row.content)));
      // During the week nothing but the commitment and counts: no judge, no wave, no place.
      expect(row.content).not.toContain(judge.id);
      expect(row.content).not.toContain(entry.id);
      expect(row.content).not.toContain('"place"');
    }

    const versions = await prisma!.ballotVersion.findMany({ where: { userId: judge.id }, orderBy: { id: "asc" } });
    expect(versions.map((version) => version.action)).toEqual(["vote", "retraction"]);
    for (const version of versions) {
      expect(version.ballot).toBe(canonicalize(JSON.parse(version.ballot)));
      expect(commitmentOf(version.ballot, version.salt)).toBe(version.commitment);
    }
    expect(JSON.parse(versions[0]!.ballot).items).toEqual([{ college: "PUBLIC", entry: entry.id, place: 1 }]);
    expect(JSON.parse(versions[1]!.ballot).items).toEqual([]);
    expect(versions[0]!.commitment).toBe(vote!.content.commitment);
    expect(versions[1]!.salt).not.toBe(versions[0]!.salt);

    // A renumbering in another round of the same stack writes a version only when that ballot changed.
    const count = await prisma!.publicLogEvent.count();
    await prisma!.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "change", onlyIfChanged: true }));
    expect(await prisma!.publicLogEvent.count()).toBe(count);
    await prisma!.ballot.update({ where: { id: ballot.id }, data: { status: "SEALED", place: 2, sealedAt: during } });
    await prisma!.$transaction((tx) => logBallotVersion(tx, { userId: judge.id, round, action: "change", onlyIfChanged: true }));
    expect(await prisma!.publicLogEvent.count()).toBe(count + 1);
  });
});
