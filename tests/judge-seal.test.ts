import { afterAll, describe, expect, it } from "vitest";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { probeInsertion } from "@/lib/binary-insertion";
import { applyBallotComparison, placeOnStack, sealFinishedBallot } from "@/lib/judge-queue";
import { nextWatchCookie, watchedClips, watchSecret } from "@/lib/judge-watch";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prisma = local ? new PrismaClient() : null;
const prefix = `seal-test-${Date.now()}`;

async function ensureSeason() {
  if (!prisma) return;
  const existing = await prisma.season.findUnique({ where: { vintage: 2027 } });
  if (existing) return existing;
  return prisma.season.create({
    data: {
      vintage: 2027,
      name: "Season One",
      startsOn: new Date("2027-01-01"),
      endsOn: new Date("2027-10-31"),
      ageAsOf: new Date("2027-10-31"),
      themes: {
        create: {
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
      },
    },
  });
}

describe.skipIf(!local)("sealing a ballot on a local database", () => {
  afterAll(async () => {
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
        isoYear: 2026,
        isoWeek: 48,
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
        isoYear: 2026,
        isoWeek: 48,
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
        isoYear: 2026,
        isoWeek: 48,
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
    let token: string | undefined;
    for (let step = 0; step < 4; step += 1) {
      const row = await prisma.ballot.findFirstOrThrow({ where: { id: ballot.id } });
      const probe = probeInsertion({ lo: row.lo, hi: row.hi });
      expect(probe.kind).toBe("probe");
      if (probe.kind !== "probe") return;
      const probeId = row.boardEntryIds[probe.index]!;
      token = nextWatchCookie({
        existing: token,
        userId: judge.id,
        ballotId: ballot.id,
        entryId: drawn.id,
        secret,
        now: servedAt,
      }) ?? undefined;
      token = nextWatchCookie({
        existing: token,
        userId: judge.id,
        ballotId: "other-ballot",
        entryId: probeId,
        secret,
        now: servedAt,
      }) ?? undefined;
      const clips = watchedClips(token, judge.id, secret);
      const outcome = await applyBallotComparison(judge.id, ballot.id, "better", clips, servedAt + 20_000);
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
        isoYear: 2026,
        isoWeek: 48,
        status: "OPEN",
        boardEntryIds: [],
        lo: 0,
        hi: 0,
      },
    });
    expect(await sealFinishedBallot(judge.id, seat.id, [])).toBe("rejected");
    const seatToken = nextWatchCookie({
      existing: undefined,
      userId: judge.id,
      ballotId: seat.id,
      entryId: second.id,
      secret,
      now: servedAt,
    });
    expect(await sealFinishedBallot(judge.id, seat.id, watchedClips(seatToken ?? undefined, judge.id, secret), servedAt + 20_000)).toBe(
      "sealed",
    );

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
              isoYear: 2026,
              isoWeek: 48,
              tollCents: 0,
              status: "SUBMITTED",
              category: "OPEN",
              sex: "M",
            },
          })
        ).id,
        college: "PUBLIC",
        isoYear: 2026,
        isoWeek: 48,
        status: "OPEN",
        boardEntryIds: [drawn.id],
        lo: 0,
        hi: 1,
      },
    });
    expect(await placeOnStack(judge.id, placed.id, 1, [])).toBe("rejected");
    const placeToken = [placed.entryId, drawn.id, second.id].reduce<string | undefined>((existing, entryId) => {
      return (
        nextWatchCookie({
          existing,
          userId: judge.id,
          ballotId: placed.id,
          entryId,
          secret,
          now: servedAt,
        }) ?? undefined
      );
    }, undefined);
    expect(
      await placeOnStack(judge.id, placed.id, 1, watchedClips(placeToken ?? undefined, judge.id, secret), servedAt + 20_000),
    ).toBe("sealed");
  });
});
