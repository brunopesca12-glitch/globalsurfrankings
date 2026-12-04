import { cache } from "react";
import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import { prisma } from "@/lib/db";
import { ageBand, saoPauloToday } from "@/lib/age";
import { athleteAccess } from "@/lib/minor-privacy";
import { loadJudgeContext } from "@/lib/judge-context";
import { isoWeek, isoWeekBounds } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";
import { applyComparison, probeInsertion } from "@/lib/binary-insertion";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { eventTitle, isCurrentModality, parseRankOrder, type RankCard } from "@/lib/comparison";
import { comparisonWatchAllows, entryIdFromWatchSrc, rankWatchBallotId, setWatchAllows, watchSecret, type WatchCookie } from "@/lib/judge-watch";
import { eligibilityFor } from "@/lib/eligibility";
import { editionLine, panelName } from "@/lib/panel";
import { judgingStreak } from "@/lib/season-clock";
import { stackAfterInsert } from "@/lib/stack";
import { agreedDutyPending, judgingDutyForUser } from "@/lib/entry-hold";
import { canSubmitOpenBallot, isJudgeableEntryStatus, visibleOpenBallots } from "@/lib/judgeable";
import {
  canJudgeEntry,
  drawComparable,
  contestKey,
  forbiddenContests,
  meanAbsoluteDeviation,
  resolveCollege,
  type College as TribunalCollege,
} from "@/lib/tribunal";

export type OpenBallot = {
  id: string;
  mode: "compare" | "seat";
  step: number;
  canUndo: boolean;
};

export type JudgeSession = {
  college: TribunalCollege | null;
  why: string;
  athlete: boolean;
  /** Agreed pending duty. While a hold is outstanding this is the capped count, not the draw. */
  pending: number;
  /** Open ballots in the weekly draw. The draw size is separate from the three-judgment hold. */
  open: number;
  dutyRemaining: number;
  dutyWaived: boolean;
  sealed: number;
  ballot: OpenBallot | null;
  accuracy: { mean: number; verdicts: number } | null;
  rankedSealed: number;
  streak: number;
  onboarded: boolean;
  namePublic: boolean;
  panel: string | null;
  destination: { event: string; edition: string } | null;
};

const EMPTY: JudgeSession = {
  college: null,
  why: "Sign in to see your college.",
  athlete: false,
  pending: 0,
  open: 0,
  dutyRemaining: 0,
  dutyWaived: false,
  sealed: 0,
  ballot: null,
  accuracy: null,
  rankedSealed: 0,
  streak: 0,
  onboarded: true,
  namePublic: false,
  panel: null,
  destination: null,
};

function randomUnit(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

type Tx = Prisma.TransactionClient;

async function lockWeek(tx: Tx, userId: string, isoYear: number, isoWeekNumber: number) {
  const key = `gsr-judge:${userId}:${isoYear}:${isoWeekNumber}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

export const ensureWeeklyQueue = cache(async (userId: string): Promise<JudgeSession> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { seats: true, athlete: { select: { id: true, birthDate: true } } },
  });
  if (!user) return EMPTY;
  if (user.accountStatus === "PENDING_GUARDIAN") {
    return { ...EMPTY, why: "Waiting for your guardian. Judging stays closed." };
  }
  const openedBirth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor ||
    (openedBirth != null && ageBand(openedBirth.toISOString().slice(0, 10), saoPauloToday()) !== "18+");

  const ctx = await loadJudgeContext();
  const week = isoWeek(new Date());
  const athleteId = user.athlete?.id ?? null;
  const forbidden = forbiddenContests(athleteId, ctx.entryContests);

  await prisma.$transaction(async (tx) => {
    await lockWeek(tx, userId, week.isoYear, week.isoWeek);
    const fresh = await tx.user.findUnique({
      where: { id: userId },
      include: { seats: true, athlete: { select: { id: true } } },
    });
    if (!fresh) return;
    const college = resolveCollege({
      role: fresh.role,
      seatedChamber: fresh.seats.some((seat) => seat.college === "CHAMBER"),
      seatedRanked: fresh.seats.some((seat) => seat.college === "RANKED"),
      upper: athleteId != null && ctx.upperAthleteIds.has(athleteId),
      enteredThisSeason: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
      override: fresh.collegeOverride,
      hasAthlete: athleteId != null,
      minor,
    });

    const existing = await tx.ballot.findMany({
      where: { userId },
      include: {
        entry: {
          select: {
            id: true,
            status: true,
            athleteId: true,
            category: true,
            sex: true,
            themeId: true,
            theme: { select: { slug: true } },
          },
        },
      },
    });

    const dropIds = existing
      .filter((ballot) => {
        if (ballot.status !== "OPEN") return false;
        if (!college || ballot.college !== college) return true;
        if (ballot.entry.status !== "SUBMITTED") return true;
        if (!isCurrentModality(ballot.entry.theme.slug, ballot.entry.category)) return true;
        return !canJudgeEntry({
          judgeAthleteId: athleteId,
          entryAthleteId: ballot.entry.athleteId,
          contest: contestKey({
            themeId: ballot.entry.themeId,
            category: ballot.entry.category,
            sex: ballot.entry.sex,
          }),
          forbidden,
        });
      })
      .map((ballot) => ballot.id);
    if (dropIds.length > 0) {
      await tx.ballot.deleteMany({ where: { id: { in: dropIds } } });
    }
    if (!college || !ctx.seasonId) return;

    const kept = existing.filter((ballot) => !dropIds.includes(ballot.id));
    // One ballot per wave for the life of the entry. A later week must not draw it again.
    const heldIds = new Set(kept.map((ballot) => ballot.entryId));
    const thisWeekCount = kept.filter(
      (ballot) => ballot.isoYear === week.isoYear && ballot.isoWeek === week.isoWeek,
    ).length;
    const need = Math.max(0, WEEKLY_JUDGING_BALLOTS - thisWeekCount);
    if (need === 0) return;

    const submitted = await tx.entry.findMany({
      where: {
        seasonId: ctx.seasonId,
        status: "SUBMITTED",
        category: { in: ["OPEN", "MASTERS_40"] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: { id: true, athleteId: true, category: true, sex: true, themeId: true },
    });
    // The draw refuses the surfer's own waves and the modality-and-division they
    // entered this season. The hold count is not this list: lib/entry-hold.ts
    // keeps a released wave released, and does not let a new entry zero that
    // count when the contest already had a wave they could judge.
    const eligible = submitted.filter(
      (entry) =>
        !heldIds.has(entry.id) &&
        canJudgeEntry({
          judgeAthleteId: athleteId,
          entryAthleteId: entry.athleteId,
          contest: contestKey({
            themeId: entry.themeId,
            category: entry.category,
            sex: entry.sex,
          }),
          forbidden,
        }),
    );
    if (eligible.length === 0) return;

    const counts = await tx.ballot.groupBy({
      by: ["entryId"],
      where: { college, entryId: { in: eligible.map((entry) => entry.id) } },
      _count: { _all: true },
    });
    const countByEntry = new Map(counts.map((row) => [row.entryId, row._count._all]));
    const picked = drawComparable(
      eligible.map((entry) => ({
        ...entry,
        collegeBallots: countByEntry.get(entry.id) ?? 0,
        edition: `${entry.themeId}:${entry.category}:${entry.sex}`,
      })),
      need,
      randomUnit,
    );

    const boards = await tx.board.findMany({
      where: { theme: { seasonId: ctx.seasonId } },
      include: { placements: { orderBy: { place: "asc" }, select: { entryId: true } } },
    });
    const boardByKey = new Map(
      boards.map((board) => [
        `${board.themeId}:${board.category}:${board.sex}`,
        board.placements.map((row) => row.entryId),
      ]),
    );

    if (picked.length === 0) return;
    // ON CONFLICT DO NOTHING. A unique violation must not abort the transaction.
    await tx.ballot.createMany({
      data: picked.map((entry) => {
        const boardEntryIds = boardByKey.get(`${entry.themeId}:${entry.category}:${entry.sex}`) ?? [];
        return {
          userId,
          entryId: entry.id,
          college,
          isoYear: week.isoYear,
          isoWeek: week.isoWeek,
          boardEntryIds,
          lo: 0,
          hi: boardEntryIds.length,
        };
      }),
      skipDuplicates: true,
    });
  });

  return readJudgeSession(userId, week.isoYear, week.isoWeek);
});

/** The queue as it stands. Does not open ballots. Safe for a page render. */
export async function readWeeklyQueue(userId: string): Promise<JudgeSession> {
  const week = isoWeek(new Date());
  return readJudgeSession(userId, week.isoYear, week.isoWeek);
}

async function readJudgeSession(userId: string, isoYear: number, isoWeekNumber: number): Promise<JudgeSession> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { seats: true, athlete: { select: { id: true, birthDate: true } } },
  });
  if (!user) return EMPTY;
  if (user.accountStatus === "PENDING_GUARDIAN") {
    return { ...EMPTY, why: "Waiting for your guardian. Judging stays closed." };
  }
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor ||
    (birth != null && ageBand(birth.toISOString().slice(0, 10), saoPauloToday()) !== "18+");
  const ctx = await loadJudgeContext();
  const athleteId = user.athlete?.id ?? null;
  const college = resolveCollege({
    role: user.role,
    seatedChamber: user.seats.some((seat) => seat.college === "CHAMBER"),
    seatedRanked: user.seats.some((seat) => seat.college === "RANKED"),
    upper: athleteId != null && ctx.upperAthleteIds.has(athleteId),
    enteredThisSeason: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
    hasAthlete: athleteId != null,
    minor,
  });
  const seat = eligibilityFor({
    role: user.role,
    hasAthlete: athleteId != null,
    minor,
    seatedChamber: user.seats.some((seat) => seat.college === "CHAMBER"),
    seatedRanked: user.seats.some((seat) => seat.college === "RANKED"),
    upper: athleteId != null && ctx.upperAthleteIds.has(athleteId),
    enteredThisSeason: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
  });

  const [weekBallots, earlierOpen, rankedSealed, sealedFinal, sealedWeeks] = await Promise.all([
    prisma.ballot.findMany({
      where: { userId, isoYear, isoWeek: isoWeekNumber },
      include: {
        entry: { select: { status: true, category: true, sex: true, theme: { select: { name: true, slug: true } } } },
        comparisons: { orderBy: { createdAt: "desc" }, select: { anchored: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.ballot.findMany({
      where: {
        userId,
        status: "OPEN",
        entry: { status: { in: ["SUBMITTED", "PLACED"] } },
        NOT: { AND: [{ isoYear }, { isoWeek: isoWeekNumber }] },
      },
      include: {
        entry: { select: { status: true, category: true, sex: true, theme: { select: { name: true, slug: true } } } },
        comparisons: { orderBy: { createdAt: "desc" }, select: { anchored: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.ballot.count({ where: { userId, status: "SEALED", college: "RANKED" } }),
    prisma.ballot.findMany({
      where: { userId, status: "SEALED", place: { not: null }, entry: { placement: { isNot: null } } },
      select: { place: true, entry: { select: { placement: { select: { place: true } } } } },
    }),
    prisma.ballot.findMany({
      where: { userId, status: "SEALED" },
      select: { isoYear: true, isoWeek: true },
      distinct: ["isoYear", "isoWeek"],
    }),
  ]);

  const asView = <T extends { status: string; entry: { status: string; theme: { slug: string }; category: string } }>(
    rows: T[],
  ) =>
    rows.map((ballot) => ({
      ballot,
      status: ballot.status,
      entryStatus: ballot.entry.status,
      current: isCurrentModality(ballot.entry.theme.slug, ballot.entry.category),
    }));
  const open = visibleOpenBallots(asView(weekBallots), asView(earlierOpen)).sort(
    (a, b) => Number(b.hi > b.lo) - Number(a.hi > a.lo) || a.createdAt.getTime() - b.createdAt.getTime(),
  );
  const sealed = weekBallots.filter((ballot) => ballot.status === "SEALED").length;
  const duty = await judgingDutyForUser(prisma, userId);
  const openCount = open.length;
  const pairs = sealedFinal
    .filter((ballot) => ballot.place != null && ballot.entry.placement)
    .map((ballot) => ({ ballotPlace: ballot.place!, finalPlace: ballot.entry.placement!.place }));
  const mean = meanAbsoluteDeviation(pairs);
  const shown = presentBallot(open);

  return {
    college,
    why: seat.why,
    athlete: athleteId != null,
    pending: agreedDutyPending({ remaining: duty.remaining, waived: duty.waived, openBallots: openCount }),
    open: openCount,
    dutyRemaining: duty.remaining,
    dutyWaived: duty.waived,
    sealed,
    ballot: shown.ballot,
    accuracy: mean == null ? null : { mean, verdicts: pairs.length },
    rankedSealed,
    streak:
      (birth ? ageBand(birth.toISOString().slice(0, 10), saoPauloToday()) : "18+") === "18+"
        ? judgingStreak(sealedWeeks, new Date())
        : 0,
    onboarded: user.judgeOnboardedAt != null,
    namePublic:
      athleteAccess({
        birthDate: user.athlete?.birthDate ?? user.birthDate,
        accountStatus: user.accountStatus,
        signedUpMinor: user.signedUpMinor,
        publicOptIn: user.publicOptIn,
      }).judgeNamePublic &&
      user.judgeNamePublic,
    panel: college ? panelName(college) : null,
    destination: shown.destination,
  };
}

function presentBallot(
  open: {
    id: string;
    comparisons: { anchored: boolean }[];
    entry: { category: string; sex: string; theme: { name: string; slug: string } };
  }[],
): { ballot: OpenBallot | null; destination: { event: string; edition: string } | null } {
  const ballot = open[0];
  if (!ballot) return { ballot: null, destination: null };
  const latest = ballot.comparisons[0];
  return {
    ballot: {
      id: ballot.id,
      mode: "compare",
      step: ballot.comparisons.length + 1,
      canUndo: latest?.anchored === true,
    },
    destination: {
      event: eventTitle(ballot.entry.theme.slug, ballot.entry.theme.name),
      edition: editionLine(ballot.entry.category, ballot.entry.sex),
    },
  };
}

export async function applyBallotComparison(
  userId: string,
  ballotId: string,
  comparison: "better" | "worse",
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
): Promise<"sealed" | "next" | "rejected"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ballot" WHERE "id" = ${ballotId} AND "userId" = ${userId} FOR UPDATE`;
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId },
        include: { entry: { select: { status: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return "rejected";
      }
      const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
      if (probe.kind !== "probe") return "rejected";
      const probeEntryId = ballot.boardEntryIds[probe.index];
      if (!probeEntryId) return "rejected";
      if (!comparisonWatchAllows(ballot.entryId, probeEntryId, ballot.id, userId, cookies, watchSecret(), now)) return "rejected";
      const next = applyComparison({ lo: ballot.lo, hi: ballot.hi }, probe.index, comparison);
      const after = probeInsertion(next);
      const sealed = after.kind === "done";
      const updated = await tx.ballot.updateMany({
        where: { id: ballot.id, status: "OPEN", lo: ballot.lo, hi: ballot.hi },
        data: {
          lo: next.lo,
          hi: next.hi,
          ...(sealed
            ? { status: "SEALED" as const, place: after.index + 1, sealedAt: new Date() }
            : {}),
        },
      });
      if (updated.count !== 1) return "rejected";
      await tx.ballotComparison.create({
        data: {
          ballotId: ballot.id,
          probeIndex: probe.index,
          probeEntryId,
          result: comparison === "better" ? "BETTER" : "WORSE",
          loBefore: ballot.lo,
          hiBefore: ballot.hi,
          anchored: true,
        },
      });
      return sealed ? "sealed" : "next";
    });
  } catch {
    return "rejected";
  }
}

export async function sealFinishedBallot(
  userId: string,
  ballotId: string,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
): Promise<"sealed" | "rejected"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ballot" WHERE "id" = ${ballotId} AND "userId" = ${userId} FOR UPDATE`;
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId },
        include: { entry: { select: { status: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return "rejected";
      }
      const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
      if (probe.kind !== "done") return "rejected";
      if (!setWatchAllows([{ ballotId: ballot.id, entryId: ballot.entryId }], cookies, userId, watchSecret(), now)) return "rejected";
      const updated = await tx.ballot.updateMany({
        where: { id: ballot.id, status: "OPEN", lo: ballot.lo, hi: ballot.hi },
        data: { status: "SEALED", place: probe.index + 1, sealedAt: new Date() },
      });
      return updated.count === 1 ? "sealed" : "rejected";
    });
  } catch {
    return "rejected";
  }
}

export async function loadJudgeStack(userId: string, ballotId: string) {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    include: { entry: { select: { themeId: true, category: true, sex: true, theme: { select: { name: true, slug: true } } } } },
  });
  if (!ballot) return null;
  const sealed = await prisma.ballot.findMany({
    where: {
      userId,
      status: "SEALED",
      entry: {
        themeId: ballot.entry.themeId,
        category: ballot.entry.category,
        sex: ballot.entry.sex,
      },
    },
    orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
    select: { entryId: true },
  });
  return {
    event: eventTitle(ballot.entry.theme.slug, ballot.entry.theme.name),
    edition: editionLine(ballot.entry.category, ballot.entry.sex),
    tiles: sealed.map((row, index) => ({ rank: index + 1, entryId: row.entryId })),
  };
}

export async function placeOnStack(
  userId: string,
  ballotId: string,
  place: number,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
): Promise<"sealed" | "rejected"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";
  try {
    return await prisma.$transaction(async (tx) => {
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId, status: "OPEN" },
        include: { entry: { select: { themeId: true, category: true, sex: true, status: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return "rejected";
      }
      const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
      if (probe.kind !== "done") return "rejected";
      const sealed = await tx.ballot.findMany({
        where: {
          userId,
          status: "SEALED",
          entry: {
            themeId: ballot.entry.themeId,
            category: ballot.entry.category,
            sex: ballot.entry.sex,
            status: "SUBMITTED",
          },
        },
        orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
      });
      const next = stackAfterInsert(
        sealed.map((row) => row.id),
        ballot.id,
        place,
      );
      if (!next) return "rejected";
      const pairs = [
        { ballotId: ballot.id, entryId: ballot.entryId },
        ...sealed.map((row) => ({ ballotId: row.id, entryId: row.entryId })),
      ];
      if (!setWatchAllows(pairs, cookies, userId, watchSecret(), now)) return "rejected";
      const stamped = new Date();
      for (let index = 0; index < next.length; index += 1) {
        const id = next[index]!;
        const rank = index + 1;
        if (id === ballot.id) {
          await tx.ballot.update({
            where: { id },
            data: { status: "SEALED", place: rank, sealedAt: stamped },
          });
        } else {
          await tx.ballot.update({ where: { id }, data: { place: rank } });
        }
      }
      return "sealed";
    });
  } catch {
    return "rejected";
  }
}

/**
 * A sealed judgment reopens once, and only while `now` is still inside the ISO week of `sealedAt`.
 * That week ends at Monday 00:00:00.000 UTC, which is Sunday 21:00:00.000 in São Paulo,
 * so Sunday 20:59:59.999 there is still inside it. The ballot's creation week is not the clock.
 */
export function canReverseSeal(input: {
  reversalCount: number;
  sealedAt: Date | null;
  now: Date;
}): boolean {
  if (input.reversalCount >= 1 || input.sealedAt == null) return false;
  const seal = isoWeek(input.sealedAt);
  const week = isoWeek(input.now);
  return week.isoYear === seal.isoYear && week.isoWeek === seal.isoWeek;
}

export async function undoStackPlacement(
  userId: string,
  ballotId: string,
  now = appNow(),
): Promise<"undone" | "rejected" | "used" | "closed"> {
  try {
    return await prisma.$transaction(async (tx) => {
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId, status: "SEALED" },
        include: { entry: { select: { themeId: true, category: true, sex: true, status: true } } },
      });
      if (!ballot || !isJudgeableEntryStatus(ballot.entry.status)) return "rejected";
      const sealed = await tx.ballot.findMany({
        where: {
          userId,
          status: "SEALED",
          entry: {
            themeId: ballot.entry.themeId,
            category: ballot.entry.category,
            sex: ballot.entry.sex,
          },
        },
        orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
      });
      const latest = sealed.reduce((best, row) => {
        const bestAt = best.sealedAt?.getTime() ?? 0;
        const rowAt = row.sealedAt?.getTime() ?? 0;
        return rowAt >= bestAt ? row : best;
      }, sealed[0]);
      if (!latest || latest.id !== ballot.id) return "rejected";
      if (ballot.sealedAt == null) return "rejected";
      const sealWeek = isoWeekBounds(ballot.sealedAt);
      const open = canReverseSeal({ reversalCount: ballot.reversalCount, sealedAt: ballot.sealedAt, now });
      if (!open) {
        const seal = isoWeek(ballot.sealedAt);
        const week = isoWeek(now);
        const inWeek = week.isoYear === seal.isoYear && week.isoWeek === seal.isoWeek;
        return inWeek ? "used" : "closed";
      }
      const rest = sealed.filter((row) => row.id !== ballot.id);
      const reopened = await tx.ballot.updateMany({
        where: {
          id: ballot.id,
          status: "SEALED",
          reversalCount: 0,
          sealedAt: { gte: sealWeek.start, lt: sealWeek.end },
        },
        data: { status: "OPEN", place: null, sealedAt: null, reversalCount: { increment: 1 } },
      });
      if (reopened.count !== 1) return ballot.reversalCount >= 1 ? "used" : "rejected";
      for (let index = 0; index < rest.length; index += 1) {
        await tx.ballot.update({ where: { id: rest[index]!.id }, data: { place: index + 1 } });
      }
      return "undone";
    });
  } catch {
    return "rejected";
  }
}

export async function undoBallotComparison(userId: string, ballotId: string): Promise<"undone" | "rejected"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ballot" WHERE "id" = ${ballotId} AND "userId" = ${userId} FOR UPDATE`;
      const ballot = await tx.ballot.findFirst({ where: { id: ballotId, userId, status: "OPEN" } });
      if (!ballot) return "rejected";
      const last = await tx.ballotComparison.findFirst({
        where: { ballotId, anchored: true },
        orderBy: { createdAt: "desc" },
      });
      if (!last) return "rejected";
      const updated = await tx.ballot.updateMany({
        where: { id: ballot.id, status: "OPEN", lo: ballot.lo, hi: ballot.hi },
        data: { lo: last.loBefore, hi: last.hiBefore },
      });
      if (updated.count !== 1) return "rejected";
      await tx.ballotComparison.delete({ where: { id: last.id } });
      return "undone";
    });
  } catch {
    return "rejected";
  }
}

async function ballotStillAllowed(userId: string, ballotId: string): Promise<boolean> {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId, status: "OPEN" },
    include: { entry: { select: { athleteId: true, themeId: true, category: true, sex: true, status: true } } },
  });
  if (!ballot) return false;
  if (!isJudgeableEntryStatus(ballot.entry.status)) {
    await prisma.ballot.delete({ where: { id: ballot.id } }).catch(() => undefined);
    return false;
  }
  if (!canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { seats: true, athlete: { select: { id: true, birthDate: true } } },
  });
  if (!user || user.accountStatus === "PENDING_GUARDIAN") return false;
  const seatBirth = user.athlete?.birthDate ?? user.birthDate;
  const minorSeat =
    user.signedUpMinor ||
    (seatBirth != null && ageBand(seatBirth.toISOString().slice(0, 10), saoPauloToday()) !== "18+");
  const ctx = await loadJudgeContext();
  const athleteId = user.athlete?.id ?? null;
  const college = resolveCollege({
    role: user.role,
    seatedChamber: user.seats.some((seat) => seat.college === "CHAMBER"),
    seatedRanked: user.seats.some((seat) => seat.college === "RANKED"),
    upper: athleteId != null && ctx.upperAthleteIds.has(athleteId),
    enteredThisSeason: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
    minor: minorSeat,
    hasAthlete: athleteId != null,
  });
  const forbidden = forbiddenContests(athleteId, ctx.entryContests);
  const ok =
    college === ballot.college &&
    canJudgeEntry({
      judgeAthleteId: athleteId,
      entryAthleteId: ballot.entry.athleteId,
      contest: contestKey({
        themeId: ballot.entry.themeId,
        category: ballot.entry.category,
        sex: ballot.entry.sex,
      }),
      forbidden,
    });
  if (!ok) {
    await prisma.ballot.delete({ where: { id: ballot.id } }).catch(() => undefined);
    return false;
  }
  return true;
}

const PEER_LIMIT = 5;

export type RankSession = {
  event: string;
  edition: string;
  cards: RankCard[];
  fresh: number;
  already: number;
  compared: number;
  /** Waves in this list whose surfer is still under 18. */
  minorCount: number;
};

function watchSrc(entryId: string): string {
  return `/judge/media/watch/${entryId}`;
}

/** The waves on one ballot: the judge's list for this division, plus other waves when that list is still a single clip. */
export async function loadRankSession(userId: string, ballotId: string): Promise<RankSession | null> {
  const anchor = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    include: {
      entry: { select: { themeId: true, category: true, sex: true, theme: { select: { slug: true, name: true } } } },
    },
  });
  if (!anchor || !isCurrentModality(anchor.entry.theme.slug, anchor.entry.category)) return null;

  const ballots = await prisma.ballot.findMany({
    where: {
      userId,
      college: anchor.college,
      entry: {
        themeId: anchor.entry.themeId,
        category: anchor.entry.category,
        sex: anchor.entry.sex,
        status: { in: ["SUBMITTED", "PLACED"] },
      },
    },
    select: { id: true, status: true, place: true, entryId: true, createdAt: true },
  });
  const open = ballots
    .filter((row) => row.status === "OPEN")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const sealed = ballots
    .filter((row) => row.status === "SEALED")
    .sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || a.createdAt.getTime() - b.createdAt.getTime());
  if (!open.some((row) => row.id === ballotId) && !sealed.some((row) => row.id === ballotId)) return null;
  if (open.length === 0) return null;

  let peers: { id: string }[] = [];
  if (open.length + sealed.length < 2) {
    const taken = new Set(ballots.map((row) => row.entryId));
    const rows = await prisma.entry.findMany({
      where: {
        themeId: anchor.entry.themeId,
        category: anchor.entry.category,
        sex: anchor.entry.sex,
        status: { in: ["SUBMITTED", "PLACED"] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: { id: true, createdAt: true, placement: { select: { place: true } } },
    });
    peers = rows
      .filter((row) => !taken.has(row.id))
      .sort(
        (a, b) =>
          (a.placement?.place ?? 999) - (b.placement?.place ?? 999) || a.createdAt.getTime() - b.createdAt.getTime(),
      )
      .slice(0, PEER_LIMIT)
      .map((row) => ({ id: row.id }));
  }

  const entryIds = [...new Set([...open.map((row) => row.entryId), ...sealed.map((row) => row.entryId), ...peers.map((row) => row.id)])];
  const subjects = entryIds.length
    ? await prisma.entry.findMany({
        where: { id: { in: entryIds } },
        select: {
          athlete: {
            select: {
              birthDate: true,
              user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
            },
          },
        },
      })
    : [];
  const minorCount = subjects.filter((row) => {
    const band = athleteAccess({
      birthDate: row.athlete.birthDate,
      accountStatus: row.athlete.user.accountStatus,
      signedUpMinor: row.athlete.user.signedUpMinor,
      publicOptIn: row.athlete.user.publicOptIn,
    }).band;
    return band === "13-15" || band === "16-17";
  }).length;

  const cards: RankCard[] = [
    ...sealed.map((row) => ({
      key: `b:${row.id}`,
      label: `Your #${row.place ?? "—"}`,
      src: watchSrc(row.entryId),
    })),
    ...open.map((row, index) => ({
      key: `b:${row.id}`,
      label: open.length === 1 ? "New wave" : `New wave ${index + 1}`,
      src: watchSrc(row.entryId),
    })),
    ...peers.map((row, index) => ({
      key: `p:${row.id}`,
      label: peers.length === 1 ? "Other wave" : `Other wave ${index + 1}`,
      src: watchSrc(row.id),
    })),
  ];

  return {
    event: eventTitle(anchor.entry.theme.slug, anchor.entry.theme.name),
    edition: editionLine(anchor.entry.category, anchor.entry.sex),
    cards,
    fresh: open.length,
    already: sealed.length,
    compared: peers.length,
    minorCount,
  };
}

export async function ballotIdForRankedClip(
  userId: string,
  entryId: string,
  openBallotIds: readonly string[],
): Promise<string | null> {
  for (const ballotId of openBallotIds) {
    const session = await loadRankSession(userId, ballotId);
    const card = session?.cards.find((item) => entryIdFromWatchSrc(item.src) === entryId);
    if (card) return rankWatchBallotId(card.key, ballotId);
  }
  return null;
}

export async function saveRankingOrder(
  userId: string,
  ballotId: string,
  rawOrder: string,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
): Promise<"saved" | "rejected"> {
  const order = parseRankOrder(rawOrder);
  if (!order) return "rejected";
  const session = await loadRankSession(userId, ballotId);
  if (!session) return "rejected";
  const pairs = session.cards.map((card) => {
    const entryId = entryIdFromWatchSrc(card.src);
    if (!entryId) return null;
    return { ballotId: rankWatchBallotId(card.key, ballotId), entryId };
  });
  if (pairs.some((pair) => !pair)) return "rejected";
  if (!setWatchAllows(pairs as { ballotId: string; entryId: string }[], cookies, userId, watchSecret(), now)) return "rejected";
  const expected = new Set(session.cards.filter((card) => card.key.startsWith("b:")).map((card) => card.key.slice(2)));
  const peers = new Set(session.cards.filter((card) => card.key.startsWith("p:")).map((card) => card.key.slice(2)));
  const submitted = order.filter((token) => token.kind === "ballot");
  if (submitted.length !== expected.size) return "rejected";
  for (const token of order) {
    if (token.kind === "ballot" && !expected.has(token.id)) return "rejected";
    if (token.kind === "peer" && !peers.has(token.id)) return "rejected";
  }
  for (const id of expected) {
    const allowed = await ballotStillAllowed(userId, id);
    if (!allowed) {
      const row = await prisma.ballot.findFirst({ where: { id, userId }, select: { status: true } });
      if (!row || row.status !== "SEALED") return "rejected";
    }
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const now = Date.now();
      let freshIndex = 0;
      for (let index = 0; index < order.length; index += 1) {
        const token = order[index]!;
        if (token.kind !== "ballot") continue;
        const place = index + 1;
        const ballot = await tx.ballot.findFirst({
          where: { id: token.id, userId },
          select: { status: true, entry: { select: { status: true } } },
        });
        if (!ballot) return "rejected";
        if (ballot.entry.status !== "SUBMITTED") continue;
        if (ballot.status === "OPEN") {
          freshIndex += 1;
          await tx.ballot.update({
            where: { id: token.id },
            data: { status: "SEALED", place, sealedAt: new Date(now + freshIndex) },
          });
        } else {
          await tx.ballot.update({ where: { id: token.id }, data: { place } });
        }
      }
      return "saved";
    });
  } catch {
    return "rejected";
  }
}

