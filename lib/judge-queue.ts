import { logBallotVersion } from "@/lib/public-log/ballot-events";
import { cache } from "react";
import { randomInt } from "node:crypto";
import type { CategoryCode, Prisma, Sex } from "@prisma/client";
import { WEEKLY_JUDGING_BALLOTS, WEEKLY_PLACEMENTS } from "@/lib/constitution";
import { prisma } from "@/lib/db";
import { idempotentTransaction } from "@/lib/tx-retry";
import { ageBand, saoPauloToday } from "@/lib/age";
import { athleteAccess } from "@/lib/minor-privacy";
import { loadJudgeContext } from "@/lib/judge-context";
import { ballotWeekOpen, entryInOpenJudgingWeek, isCarryoverEntry, judgingBounds, judgingWeek, sealWeekOpen } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";
import { applyComparison, probeInsertion } from "@/lib/binary-insertion";
import { SEASON_SLUGS } from "@/lib/catalogue";
import { CURRENT_CATEGORY_CODES, eventTitle, isCurrentModality, parseRankOrder, type RankCard } from "@/lib/comparison";
import { watchFloorForEntries } from "@/lib/clip-duration";
import { comparisonWatchAllows, entryIdFromWatchSrc, rankWatchBallotId, setWatchAllows, watchFloorRemainingMs, watchSecret, type WatchCookie } from "@/lib/judge-watch";
import { eligibilityFor } from "@/lib/eligibility";
import { editionLine, panelName } from "@/lib/panel";
import { judgingStreak } from "@/lib/season-clock";
import { insertionWatchPairs } from "@/lib/insert-list";
import { acceptedPairs, type PairWrite } from "@/lib/pair-answers";
import { distinctVideos, sameVideoIds, sharesVideo, type VideoIdentity } from "@/lib/video-identity";
import { stackAfterInsert } from "@/lib/stack";
import { agreedDutyPending, judgingDutyForUser } from "@/lib/entry-hold";
import {
  MINOR_CONSENT_SELECT,
  type MinorConsentFacts,
  canSubmitOpenBallot,
  isJudgeableEntryStatus,
  minorWithoutActiveConsent,
  visibleOpenBallots,
} from "@/lib/judgeable";
import {
  canJudgeEntry,
  drawNeighborBatch,
  contestKey,
  forbiddenContests,
  meanAbsoluteDeviation,
  resolveSeatedCollege,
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

/** What the database holds about each entry's video, for the same-video guard (lib/video-identity.ts). */
async function videoIdentities(client: Pick<Tx, "entry">, ids: readonly string[]): Promise<Map<string, VideoIdentity>> {
  const map = new Map<string, VideoIdentity>();
  if (ids.length === 0) return map;
  const rows = await client.entry.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, contentSha256: true, publicSha256: true, media: { select: { blobPath: true } } },
  });
  for (const row of rows) {
    map.set(row.id, {
      id: row.id,
      blobPath: row.media?.blobPath ?? null,
      contentSha256: row.contentSha256,
      publicSha256: row.publicSha256,
    });
  }
  return map;
}

function identityOf(map: Map<string, VideoIdentity>, id: string): VideoIdentity {
  return map.get(id) ?? { id };
}

/**
 * Open ballots whose wave plays the same video as a sealed wave on this judge's list, or as an
 * earlier open ballot. A ballot can never be asked to compare a video against itself.
 */
export function sameVideoOpenBallotIds(
  ballots: readonly { id: string; status: string; entryId: string }[],
  identities: Map<string, VideoIdentity>,
): string[] {
  const drop: string[] = [];
  const keptEntries: VideoIdentity[] = [];
  for (const ballot of ballots.filter((row) => row.status === "SEALED")) keptEntries.push(identityOf(identities, ballot.entryId));
  for (const ballot of ballots.filter((row) => row.status === "OPEN")) {
    const mine = identityOf(identities, ballot.entryId);
    if (keptEntries.some((other) => other.id !== mine.id && sharesVideo(mine, other))) {
      drop.push(ballot.id);
      continue;
    }
    keptEntries.push(mine);
  }
  return drop;
}

function randomUnit(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

type Tx = Prisma.TransactionClient;
type DrawnEntry = {
  id: string;
  athleteId: string;
  category: CategoryCode;
  sex: Sex;
  themeId: string;
  isoYear: number;
  isoWeek: number;
  collegeBallots: number;
  edition: string;
};

async function lockWeek(tx: Tx, userId: string, isoYear: number, isoWeekNumber: number) {
  const key = `gsr-judge:${userId}:${isoYear}:${isoWeekNumber}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}


const SUBMITTED_DRAW_WHERE: Pick<Prisma.EntryWhereInput, "status" | "reviewStatus" | "category" | "theme"> = {
  status: "SUBMITTED",
  reviewStatus: "CLEAR",
  category: { in: [...CURRENT_CATEGORY_CODES] },
  theme: { slug: { in: [...SEASON_SLUGS] } },
};

type DrawCandidate = {
  id: string;
  athleteId: string;
  category: CategoryCode;
  sex: Sex;
  themeId: string;
  isoYear: number;
  isoWeek: number;
  holdReason?: string | null;
  athlete: MinorConsentFacts;
};

/**
 * A ballot stays on the /judge desk while its wave is in the open judging week,
 * or while it is a carried-over wave from an earlier week (QUORUM / DUTY / REVIEW).
 * Ordinary closed weeks stay off the desk.
 */
export function ballotOnOpenDesk(
  entry: { isoYear: number; isoWeek: number; holdReason?: string | null },
  now: Date,
): boolean {
  return entryInOpenJudgingWeek(entry, now) || isCarryoverEntry(entry, now);
}

/** Same filters the weekly draw uses. Shared so the login exists-check cannot drift. */
export function isEligibleForJudgeDraw(
  entry: DrawCandidate,
  input: {
    now: Date;
    today: string;
    heldIds: Set<string>;
    judgeAthleteId: string | null;
    forbidden: ReturnType<typeof forbiddenContests>;
  },
): boolean {
  const drawable = entryInOpenJudgingWeek(entry, input.now) || isCarryoverEntry(entry, input.now);
  return (
    drawable &&
    !input.heldIds.has(entry.id) &&
    !minorWithoutActiveConsent(entry.athlete, input.today) &&
    canJudgeEntry({
      judgeAthleteId: input.judgeAthleteId,
      entryAthleteId: entry.athleteId,
      contest: contestKey({
        themeId: entry.themeId,
        category: entry.category,
        sex: entry.sex,
      }),
      forbidden: input.forbidden,
    })
  );
}

type ExistingDrawBallot = {
  id: string;
  status: string;
  college: TribunalCollege | null;
  entryId: string;
  entry: {
    status: string;
    reviewStatus: string;
    athleteId: string;
    category: CategoryCode;
    sex: Sex;
    themeId: string;
    theme: { slug: string };
    athlete: MinorConsentFacts;
  };
};

function shouldDropOpenBallot(
  ballot: ExistingDrawBallot,
  input: {
    college: TribunalCollege | null;
    today: string;
    judgeAthleteId: string | null;
    forbidden: ReturnType<typeof forbiddenContests>;
  },
): boolean {
  if (ballot.status !== "OPEN") return false;
  if (!input.college || ballot.college !== input.college) return true;
  if (ballot.entry.status !== "SUBMITTED") return true;
  if (ballot.entry.reviewStatus !== "CLEAR") return true;
  // A minor's wave whose guardian consent was revoked after submit leaves the judge's queue.
  if (minorWithoutActiveConsent(ballot.entry.athlete, input.today)) return true;
  if (!isCurrentModality(ballot.entry.theme.slug, ballot.entry.category)) return true;
  return !canJudgeEntry({
    judgeAthleteId: input.judgeAthleteId,
    entryAthleteId: ballot.entry.athleteId,
    contest: contestKey({
      themeId: ballot.entry.themeId,
      category: ballot.entry.category,
      sex: ballot.entry.sex,
    }),
    forbidden: input.forbidden,
  });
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
  const now = appNow();
  const week = judgingWeek(now);
  const athleteId = user.athlete?.id ?? null;
  const forbidden = forbiddenContests(athleteId, ctx.entryContests);

  // Everything that can be read is read here, outside any transaction. The transaction below
  // only locks, deletes the ballots that no longer qualify, rechecks, and inserts. Before this,
  // every page render for a signed-in judge (Header.tsx:39 too) held a pooled connection for the
  // whole decision, and six judges at once starved the pool: P2028 on GET /judge/ballot.
  const college = resolveSeatedCollege({
    role: user.role,
    seats: user.seats,
    athleteId,
    chamberAthleteIds: ctx.chamberAthleteIds,
    enteredAthleteIds: ctx.enteredAthleteIds,
    override: user.collegeOverride,
    minor,
  });

  const existing = await prisma.ballot.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      entry: {
        select: {
          id: true,
          status: true,
          reviewStatus: true,
          athleteId: true,
          category: true,
          sex: true,
          themeId: true,
          theme: { select: { slug: true } },
          athlete: MINOR_CONSENT_SELECT,
        },
      },
    },
  });

  const today = saoPauloToday();
  // Same-video guard: a wave that plays the video of another wave on this judge's list is never compared.
  const heldIdentities = await videoIdentities(
    prisma,
    existing.map((ballot) => ballot.entryId),
  );
  const sameVideoDrop = new Set(sameVideoOpenBallotIds(existing, heldIdentities));
  const dropIds = existing
    .filter(
      (ballot) =>
        sameVideoDrop.has(ballot.id) ||
        shouldDropOpenBallot(ballot, { college, today, judgeAthleteId: athleteId, forbidden }),
    )
    .map((ballot) => ballot.id);

  const kept = existing.filter((ballot) => !dropIds.includes(ballot.id));
  // One ballot per wave for the life of the entry. A later week must not draw it again.
  const heldIds = new Set(kept.map((ballot) => ballot.entryId));
  const passed = await prisma.judgePass.findMany({ where: { userId }, select: { entryId: true } }).catch(() => []);
  for (const row of passed) heldIds.add(row.entryId);
  const thisWeekCount = kept.filter(
    (ballot) => ballot.isoYear === week.isoYear && ballot.isoWeek === week.isoWeek,
  ).length;
  const need = Math.max(0, WEEKLY_JUDGING_BALLOTS - thisWeekCount);

  let picked: DrawnEntry[] = [];
  let boardByKey = new Map<string, string[]>();
  if (need > 0 && college && ctx.seasonId) {
    const submitted = await prisma.entry.findMany({
      where: {
        seasonId: ctx.seasonId,
        ...SUBMITTED_DRAW_WHERE,
      },
      select: {
        id: true,
        athleteId: true,
        category: true,
        sex: true,
        themeId: true,
        isoYear: true,
        isoWeek: true,
        holdReason: true,
        athlete: MINOR_CONSENT_SELECT,
      },
    });
    // The draw refuses the surfer's own waves and the modality-and-division they
    // entered this season. The open judging week is drawn. A closed week is drawn
    // again only while the wave is still submitted for quorum, or it was duty-held
    // and that hold has since been released.
    const eligible = submitted.filter((entry) =>
      isEligibleForJudgeDraw(entry, { now, today, heldIds, judgeAthleteId: athleteId, forbidden }),
    );
    if (eligible.length > 0) {
      const counts = await prisma.ballot.groupBy({
        by: ["entryId"],
        where: { college, entryId: { in: eligible.map((entry) => entry.id) } },
        _count: { _all: true },
      });
      const countByEntry = new Map(counts.map((row) => [row.entryId, row._count._all]));
      const listedEditions = kept
        .filter((ballot) => ballot.status === "SEALED")
        .map((ballot) => `${ballot.entry.themeId}:${ballot.entry.category}:${ballot.entry.sex}`);
      const eligibleIdentities = await videoIdentities(
        prisma,
        eligible.map((entry) => entry.id),
      );
      const heldVideos = kept.map((ballot) => identityOf(heldIdentities, ballot.entryId));
      const distinct = new Set(
        distinctVideos(
          eligible.map((entry) => identityOf(eligibleIdentities, entry.id)),
          heldVideos,
        ).map((identity) => identity.id),
      );
      const drawable = eligible.filter((entry) => distinct.has(entry.id));
      picked = drawNeighborBatch(
        drawable.map((entry) => ({
          ...entry,
          collegeBallots: countByEntry.get(entry.id) ?? 0,
          edition: `${entry.themeId}:${entry.category}:${entry.sex}`,
        })),
        need,
        randomUnit,
        listedEditions,
        WEEKLY_PLACEMENTS,
      );
      if (picked.length > 0) {
        const boards = await prisma.board.findMany({
          where: { theme: { seasonId: ctx.seasonId } },
          include: { placements: { orderBy: { place: "asc" }, select: { entryId: true } } },
        });
        boardByKey = new Map(
          boards.map((board) => [
            `${board.themeId}:${board.category}:${board.sex}`,
            board.placements.map((row) => row.entryId),
          ]),
        );
      }
    }
  }

  // The common case, a judge whose week is already drawn, never opens a transaction.
  if (dropIds.length > 0 || picked.length > 0) {
    // Idempotent: one advisory lock per judge and week, then a recheck of what is held now.
    // A second request for the same judge waits on the lock, sees the first one's ballots,
    // and inserts nothing. (userId, entryId) is unique and the insert skips duplicates, so a
    // retry after P2028 cannot double-draw.
    await idempotentTransaction(async (tx) => {
      await lockWeek(tx, userId, week.isoYear, week.isoWeek);
      if (dropIds.length > 0) {
        // Only ballots that are still open. A seal that landed since the read stays.
        await tx.ballot.deleteMany({ where: { id: { in: dropIds }, userId, status: "OPEN" } });
      }
      if (picked.length === 0) return;
      const current = await tx.ballot.findMany({
        where: { userId },
        select: { entryId: true, isoYear: true, isoWeek: true },
      });
      const heldNow = new Set(current.map((ballot) => ballot.entryId));
      const weekNow = current.filter(
        (ballot) => ballot.isoYear === week.isoYear && ballot.isoWeek === week.isoWeek,
      ).length;
      const room = Math.max(0, WEEKLY_JUDGING_BALLOTS - weekNow);
      const toCreate = picked.filter((entry) => !heldNow.has(entry.id)).slice(0, room);
      if (toCreate.length === 0 || !college) return;
      // ON CONFLICT DO NOTHING. A unique violation must not abort the transaction.
      await tx.ballot.createMany({
        data: toCreate.map((entry) => {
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
  }

  return readJudgeSession(userId, week.isoYear, week.isoWeek);
});

/** The queue as it stands. Does not open ballots. Safe for a page render. */

/**
 * Read-only landing check used after a successful sign-in. Returns whether at
 * least one wave is already on this judge's desk or could be drawn for them,
 * using the same eligibility rules as ensureWeeklyQueue. It never writes.
 */
export async function readPostAuthJudgeState(userId: string): Promise<{
  hasEligibleWave: boolean;
  onboarded: boolean;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { seats: true, athlete: { select: { id: true, birthDate: true } } },
  });
  if (!user || user.accountStatus === "PENDING_GUARDIAN") {
    return { hasEligibleWave: false, onboarded: Boolean(user?.judgeOnboardedAt) };
  }
  const openedBirth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor ||
    (openedBirth != null && ageBand(openedBirth.toISOString().slice(0, 10), saoPauloToday()) !== "18+");

  const ctx = await loadJudgeContext();
  const now = appNow();
  const athleteId = user.athlete?.id ?? null;
  const forbidden = forbiddenContests(athleteId, ctx.entryContests);
  const college = resolveSeatedCollege({
    role: user.role,
    seats: user.seats,
    athleteId,
    chamberAthleteIds: ctx.chamberAthleteIds,
    enteredAthleteIds: ctx.enteredAthleteIds,
    override: user.collegeOverride,
    minor,
  });

  const existing = await prisma.ballot.findMany({
    where: { userId },
    include: {
      entry: {
        select: {
          id: true,
          status: true,
          reviewStatus: true,
          athleteId: true,
          category: true,
          sex: true,
          themeId: true,
          theme: { select: { slug: true } },
          athlete: MINOR_CONSENT_SELECT,
        },
      },
    },
  });

  const today = saoPauloToday();
  const kept = existing.filter(
    (ballot) => !shouldDropOpenBallot(ballot, { college, today, judgeAthleteId: athleteId, forbidden }),
  );
  if (kept.some((ballot) => ballot.status === "OPEN")) {
    return { hasEligibleWave: true, onboarded: Boolean(user.judgeOnboardedAt) };
  }

  if (!college || !ctx.seasonId) {
    return { hasEligibleWave: false, onboarded: Boolean(user.judgeOnboardedAt) };
  }

  const heldIds = new Set(kept.map((ballot) => ballot.entryId));
  const passedRows = await prisma.judgePass.findMany({ where: { userId }, select: { entryId: true } }).catch(() => []);
  for (const row of passedRows) heldIds.add(row.entryId);
  const submitted = await prisma.entry.findMany({
    where: {
      seasonId: ctx.seasonId,
      ...SUBMITTED_DRAW_WHERE,
    },
    select: {
      id: true,
      athleteId: true,
      category: true,
      sex: true,
      themeId: true,
      isoYear: true,
      isoWeek: true,
      holdReason: true,
      athlete: MINOR_CONSENT_SELECT,
    },
  });
  const hasEligibleWave = submitted.some((entry) =>
    isEligibleForJudgeDraw(entry, { now, today, heldIds, judgeAthleteId: athleteId, forbidden }),
  );
  return { hasEligibleWave, onboarded: Boolean(user.judgeOnboardedAt) };
}

export async function readWeeklyQueue(userId: string): Promise<JudgeSession> {
  const week = judgingWeek(appNow());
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
  const college = resolveSeatedCollege({
    role: user.role,
    seats: user.seats,
    athleteId,
    chamberAthleteIds: ctx.chamberAthleteIds,
    enteredAthleteIds: ctx.enteredAthleteIds,
    override: user.collegeOverride,
    minor,
  });
  const seat = eligibilityFor({
    role: user.role,
    hasAthlete: athleteId != null,
    minor,
    seatedLegends: user.seats.some((row) => row.college === "LEGENDS"),
    seatedProfessionals: user.seats.some((row) => row.college === "PROFESSIONALS"),
    chamber: athleteId != null && ctx.chamberAthleteIds.has(athleteId),
    ranked: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
  });

  const [weekBallots, earlierOpen, rankedSealed, sealedFinal, sealedWeeks] = await Promise.all([
    prisma.ballot.findMany({
      where: { userId, isoYear, isoWeek: isoWeekNumber },
      include: {
        entry: { select: { status: true, category: true, sex: true, isoYear: true, isoWeek: true, holdReason: true, theme: { select: { name: true, slug: true } }, athlete: MINOR_CONSENT_SELECT } },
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
        entry: { select: { status: true, category: true, sex: true, isoYear: true, isoWeek: true, holdReason: true, theme: { select: { name: true, slug: true } }, athlete: MINOR_CONSENT_SELECT } },
        comparisons: { orderBy: { createdAt: "desc" }, select: { anchored: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.ballot.count({ where: { userId, status: "SEALED", ...(college ? { college } : {}) } }),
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
  const clock = appNow();
  const today = saoPauloToday();
  // An open ballot on a minor's wave without an active guardian consent is not on the desk.
  const stillOpen = <T extends { status: string; entry: { isoYear: number; isoWeek: number; holdReason?: string | null; athlete: MinorConsentFacts } }>(
    rows: T[],
  ) =>
    rows.filter(
      (row) =>
        ballotOnOpenDesk(row.entry, clock) &&
        !(row.status === "OPEN" && minorWithoutActiveConsent(row.entry.athlete, today)),
    );
  const open = visibleOpenBallots(asView(stillOpen(weekBallots)), asView(stillOpen(earlierOpen))).sort(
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
): Promise<"sealed" | "next" | "rejected" | "closed"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ballot" WHERE "id" = ${ballotId} AND "userId" = ${userId} FOR UPDATE`;
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId },
        include: { entry: { select: { status: true, holdReason: true, isoYear: true, isoWeek: true, themeId: true, category: true, sex: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return "rejected";
      }
      const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
      if (probe.kind !== "probe") return "rejected";
      const probeEntryId = ballot.boardEntryIds[probe.index];
      if (!probeEntryId) return "rejected";
      // Never pair a wave against itself or against a wave that plays the same video.
      const pairIdentities = await videoIdentities(tx, [ballot.entryId, probeEntryId]);
      if (sameVideoIds(identityOf(pairIdentities, ballot.entryId), [identityOf(pairIdentities, probeEntryId)]).length > 0) {
        return "rejected";
      }
      const floorMs = await watchFloorForEntries([ballot.entryId, probeEntryId]);
      if (!comparisonWatchAllows(ballot.entryId, probeEntryId, ballot.id, userId, cookies, watchSecret(), now, floorMs)) return "rejected";
      const next = applyComparison({ lo: ballot.lo, hi: ballot.hi }, probe.index, comparison);
      const after = probeInsertion(next);
      const sealed = after.kind === "done";
      if (sealed && !ballotWeekOpen(ballot.entry, new Date(now))) return "closed";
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
      await logBallotVersion(tx, { userId, round: roundOf(ballot), action: "vote" });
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
): Promise<"sealed" | "rejected" | "closed"> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return "rejected";
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ballot" WHERE "id" = ${ballotId} AND "userId" = ${userId} FOR UPDATE`;
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId },
        include: { entry: { select: { status: true, holdReason: true, isoYear: true, isoWeek: true, themeId: true, category: true, sex: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return "rejected";
      }
      if (!ballotWeekOpen(ballot.entry, new Date(now))) return "closed";
      const probe = probeInsertion({ lo: ballot.lo, hi: ballot.hi });
      if (probe.kind !== "done") return "rejected";
      const seatFloorMs = await watchFloorForEntries([ballot.entryId]);
      if (!setWatchAllows([{ ballotId: ballot.id, entryId: ballot.entryId }], cookies, userId, watchSecret(), now, seatFloorMs)) return "rejected";
      const updated = await tx.ballot.updateMany({
        where: { id: ballot.id, status: "OPEN", lo: ballot.lo, hi: ballot.hi },
        data: { status: "SEALED", place: probe.index + 1, sealedAt: new Date() },
      });
      if (updated.count !== 1) return "rejected";
      await logBallotVersion(tx, { userId, round: roundOf(ballot), action: "vote" });
      return "sealed";
    });
  } catch {
    return "rejected";
  }
}

/**
 * Sealed waves the judge can still see and must watch as insertion neighbours.
 * Same rule as the stack tiles: a minor without an active guardian consent is
 * hidden (S3) and stays SEALED, but it is not part of the list or the 10 s rule.
 */
function sealedStillInJudging<T extends { entry: { athlete: MinorConsentFacts } }>(
  rows: readonly T[],
  todayIso: string,
): T[] {
  return rows.filter((row) => !minorWithoutActiveConsent(row.entry.athlete, todayIso));
}

export async function loadJudgeStack(userId: string, ballotId: string) {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    include: { entry: { select: { themeId: true, category: true, sex: true, reviewStatus: true, theme: { select: { name: true, slug: true } } } } },
  });
  if (!ballot || ballot.entry.reviewStatus !== "CLEAR") return null;
  const sealed = await prisma.ballot.findMany({
    where: {
      userId,
      status: "SEALED",
      entry: {
        themeId: ballot.entry.themeId,
        category: ballot.entry.category,
        sex: ballot.entry.sex,
        reviewStatus: "CLEAR",
      },
    },
    orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
    select: { entryId: true, entry: { select: { athlete: MINOR_CONSENT_SELECT } } },
  });
  // A sealed wave by a minor without an active guardian consent is not shown. Its ballot stays.
  // The wave on this ballot is never a neighbor of itself, including after a seal that
  // re-renders /judge/confirm before the browser leaves that page.
  const today = saoPauloToday();
  const visible = sealedStillInJudging(sealed, today).filter((row) => row.entryId !== ballot.entryId);
  return {
    event: eventTitle(ballot.entry.theme.slug, ballot.entry.theme.name),
    edition: editionLine(ballot.entry.category, ballot.entry.sex),
    entryId: ballot.entryId,
    status: ballot.status,
    place: ballot.place,
    tiles: visible.map((row, index) => ({ rank: index + 1, entryId: row.entryId })),
  };
}

export type PlaceOnStackResult =
  | { outcome: "sealed" | "rejected" | "closed" }
  | { outcome: "early"; remainingMs: number };

export async function placeOnStack(
  userId: string,
  ballotId: string,
  place: number,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
  pairs?: unknown,
): Promise<"sealed" | "rejected" | "closed" | "early"> {
  return (await placeOnStackResult(userId, ballotId, place, cookies, now, pairs)).outcome;
}

/**
 * Idempotent. A retry after a save whose answer was lost finds the ballot already sealed at
 * that place and gets "sealed" back, with no write. It never places the wave twice and never
 * refuses a seal that was recorded. Any other refusal is unchanged.
 */
export async function placeOnStackResult(
  userId: string,
  ballotId: string,
  place: number,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
  pairs?: unknown,
): Promise<PlaceOnStackResult> {
  const result = await placeOnStackOnce(userId, ballotId, place, cookies, now, pairs);
  if (result.outcome !== "rejected") return result;
  return (await sealedAtPlace(userId, ballotId, place)) ? { outcome: "sealed" } : result;
}

/** This judge's ballot is already SEALED at exactly this place. */
export async function sealedAtPlace(userId: string, ballotId: string, place: number): Promise<boolean> {
  if (!Number.isInteger(place) || place < 1) return false;
  try {
    const row = await prisma.ballot.findFirst({
      where: { id: ballotId, userId, status: "SEALED", place },
      select: { id: true },
    });
    return row != null;
  } catch {
    return false;
  }
}

async function placeOnStackOnce(
  userId: string,
  ballotId: string,
  place: number,
  cookies: readonly WatchCookie[] = [],
  now = Date.now(),
  pairAnswers?: unknown,
): Promise<PlaceOnStackResult> {
  const allowed = await ballotStillAllowed(userId, ballotId);
  if (!allowed) return { outcome: "rejected" };
  try {
    return await prisma.$transaction(async (tx) => {
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId, status: "OPEN" },
        include: { entry: { select: { themeId: true, category: true, sex: true, status: true, holdReason: true, isoYear: true, isoWeek: true } } },
      });
      if (!ballot || !canSubmitOpenBallot({ status: ballot.status, entryStatus: ballot.entry.status })) {
        return { outcome: "rejected" };
      }
      if (!ballotWeekOpen(ballot.entry, new Date(now))) return { outcome: "closed" };
      const sealed = await tx.ballot.findMany({
        where: {
          userId,
          status: "SEALED",
          entry: {
            themeId: ballot.entry.themeId,
            category: ballot.entry.category,
            sex: ballot.entry.sex,
            status: "SUBMITTED",
            reviewStatus: "CLEAR",
          },
        },
        orderBy: [{ place: "asc" }, { sealedAt: "asc" }],
        select: { id: true, entryId: true, entry: { select: { athlete: MINOR_CONSENT_SELECT } } },
      });
      // Same visible set as loadJudgeStack, so the 10 s neighbours match the tiles the judge can watch.
      const today = saoPauloToday(new Date(now));
      const visible = sealedStillInJudging(sealed, today);
      const hidden = sealed.filter((row) => !visible.some((item) => item.id === row.id));
      const pairs = insertionWatchPairs(
        { ballotId: ballot.id, entryId: ballot.entryId },
        visible.map((row) => ({ ballotId: row.id, entryId: row.entryId })),
        place,
      );
      const next = stackAfterInsert(
        visible.map((row) => row.id),
        ballot.id,
        place,
      );
      if (!pairs || !next) return { outcome: "rejected" };
      const aboveEntry = place > 1 ? (visible[place - 2]?.entryId ?? null) : null;
      const belowEntry = place <= visible.length ? (visible[place - 1]?.entryId ?? null) : null;
      let storedPairs: PairWrite[] | null = null;
      if (pairAnswers !== undefined) {
        storedPairs = acceptedPairs(pairAnswers, aboveEntry, belowEntry);
        if (!storedPairs) return { outcome: "rejected" };
      }
      // Never place a wave among waves that play the same video, itself included.
      const stackIdentities = await videoIdentities(tx, [ballot.entryId, ...visible.map((row) => row.entryId)]);
      const mine = identityOf(stackIdentities, ballot.entryId);
      const clash = visible.some((row) => row.entryId === ballot.entryId || sharesVideo(mine, identityOf(stackIdentities, row.entryId)));
      if (clash) return { outcome: "rejected" };
      // The floor is the longest clip the judge must compare: the new wave and its neighbours.
      const floorMs = await watchFloorForEntries(pairs.map((pair) => pair.entryId));
      const remainingMs = watchFloorRemainingMs(pairs, cookies, userId, watchSecret(), now, floorMs);
      if (remainingMs > 0) return { outcome: "early", remainingMs };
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
      // Hidden SEALED ballots stay sealed and move after the visible stack so places stay unique.
      for (let index = 0; index < hidden.length; index += 1) {
        await tx.ballot.update({
          where: { id: hidden[index]!.id },
          data: { place: next.length + index + 1 },
        });
      }
      if (storedPairs) {
        await tx.ballotPairAnswer.deleteMany({ where: { ballotId: ballot.id } });
        if (storedPairs.length > 0) {
          await tx.ballotPairAnswer.createMany({
            data: storedPairs.map((pair) => ({
              ballotId: ballot.id,
              neighborEntryId: pair.neighborEntryId,
              slot: pair.slot,
              answer: pair.answer,
            })),
          });
        }
      }
      await logBallotVersion(tx, { userId, round: roundOf(ballot), action: "vote" });
      await logShiftedRounds(tx, userId, roundOf(ballot), new Date(now));
      return { outcome: "sealed" };
    });
  } catch {
    return { outcome: "rejected" };
  }
}

/**
 * A judge may change a placement any number of times until judging closes,
 * Sunday 23:59:59.999 UTC of the week that contains `sealedAt`.
 */
export function canReverseSeal(input: {
  reversalCount: number;
  sealedAt: Date | null;
  now: Date;
}): boolean {
  if (input.sealedAt == null) return false;
  const seal = judgingWeek(input.sealedAt);
  const week = judgingWeek(input.now);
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
        include: { entry: { select: { themeId: true, category: true, sex: true, status: true, holdReason: true, isoYear: true, isoWeek: true, athlete: MINOR_CONSENT_SELECT } } },
      });
      if (!ballot || !isJudgeableEntryStatus(ballot.entry.status)) return "rejected";
      // The wave of a minor without an active guardian consent cannot be reopened. Reopening it
      // would hand it to the next queue sweep, which deletes OPEN ballots. The SEALED ballot stays.
      if (minorWithoutActiveConsent(ballot.entry.athlete, saoPauloToday())) return "rejected";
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
      const sealWeek = judgingBounds(ballot.sealedAt);
      const open = canReverseSeal({ reversalCount: ballot.reversalCount, sealedAt: ballot.sealedAt, now });
      if (!open) return "closed";
      const rest = sealed.filter((row) => row.id !== ballot.id);
      const reopened = await tx.ballot.updateMany({
        where: {
          id: ballot.id,
          status: "SEALED",
          sealedAt: { gte: sealWeek.start, lt: sealWeek.end },
        },
        data: { status: "OPEN", place: null, sealedAt: null, reversalCount: { increment: 1 } },
      });
      if (reopened.count !== 1) return "rejected";
      await tx.ballotPairAnswer.deleteMany({ where: { ballotId: ballot.id } });
      for (let index = 0; index < rest.length; index += 1) {
        await tx.ballot.update({ where: { id: rest[index]!.id }, data: { place: index + 1 } });
      }
      // "Undo" is a retraction version of the ballot, never a removal (Pacote nº 4 instr. 1).
      await logBallotVersion(tx, { userId, round: roundOf(ballot), action: "retraction" });
      await logShiftedRounds(tx, userId, roundOf(ballot), new Date(now));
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
      const ballot = await tx.ballot.findFirst({
        where: { id: ballotId, userId, status: "OPEN" },
        include: { entry: { select: { themeId: true, category: true, sex: true } } },
      });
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
      await logBallotVersion(tx, { userId, round: roundOf(ballot), action: "retraction" });
      return "undone";
    });
  } catch {
    return "rejected";
  }
}

/**
 * True when this judge's ballot is gone, or its wave left judging because its minor surfer has no
 * active guardian consent. Read-only: used to tell the judge why a save was refused.
 */
export async function waveLeftJudging(userId: string, ballotId: string): Promise<boolean> {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    select: { entry: { select: { athlete: MINOR_CONSENT_SELECT } } },
  });
  if (!ballot) return true;
  return minorWithoutActiveConsent(ballot.entry.athlete, saoPauloToday());
}

async function ballotStillAllowed(userId: string, ballotId: string): Promise<boolean> {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId, status: "OPEN" },
    include: {
      entry: { select: { athleteId: true, themeId: true, category: true, sex: true, status: true, reviewStatus: true, athlete: MINOR_CONSENT_SELECT } },
    },
  });
  if (!ballot) return false;
  if (!isJudgeableEntryStatus(ballot.entry.status) || ballot.entry.reviewStatus !== "CLEAR") {
    await prisma.ballot.delete({ where: { id: ballot.id } }).catch(() => undefined);
    return false;
  }
  if (minorWithoutActiveConsent(ballot.entry.athlete, saoPauloToday())) {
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
  const college = resolveSeatedCollege({
    role: user.role,
    seats: user.seats,
    athleteId,
    chamberAthleteIds: ctx.chamberAthleteIds,
    enteredAthleteIds: ctx.enteredAthleteIds,
    override: user.collegeOverride,
    minor: minorSeat,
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
      entry: { select: { themeId: true, category: true, sex: true, isoYear: true, isoWeek: true, theme: { select: { slug: true, name: true } } } },
    },
  });
  const now = appNow();
  if (!anchor || !isCurrentModality(anchor.entry.theme.slug, anchor.entry.category)) return null;
  if (!entryInOpenJudgingWeek(anchor.entry, now)) return null;

  const ballots = await prisma.ballot.findMany({
    where: {
      userId,
      college: anchor.college,
      entry: {
        themeId: anchor.entry.themeId,
        category: anchor.entry.category,
        sex: anchor.entry.sex,
        status: { in: ["SUBMITTED", "PLACED"] },
        reviewStatus: "CLEAR",
        isoYear: anchor.entry.isoYear,
        isoWeek: anchor.entry.isoWeek,
      },
    },
    select: {
      id: true,
      status: true,
      place: true,
      entryId: true,
      createdAt: true,
      entry: { select: { isoYear: true, isoWeek: true, athlete: MINOR_CONSENT_SELECT } },
    },
  });
  const today = saoPauloToday();
  const shown = ballots.filter(
    (row) =>
      entryInOpenJudgingWeek(row.entry, now) &&
      // OPEN and SEALED alike: the wave is not in the list and cannot be played. Nothing is deleted here.
      !minorWithoutActiveConsent(row.entry.athlete, today),
  );
  const open = shown
    .filter((row) => row.status === "OPEN")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const sealed = shown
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
        reviewStatus: "CLEAR",
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: {
        id: true,
        createdAt: true,
        isoYear: true,
        isoWeek: true,
        placement: { select: { place: true } },
        athlete: MINOR_CONSENT_SELECT,
      },
    });
    peers = rows
      .filter(
        (row) =>
          !taken.has(row.id) &&
          entryInOpenJudgingWeek(row, now) &&
          !minorWithoutActiveConsent(row.athlete, today),
      )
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
): Promise<"saved" | "rejected" | "closed"> {
  const anchor = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    select: { entry: { select: { status: true, holdReason: true, isoYear: true, isoWeek: true } } },
  });
  // A ranking loaded on Sunday and saved on Monday is a closed week, not a generic failure.
  // A still-submitted rollover wave keeps accepting a seal.
  if (anchor && !ballotWeekOpen(anchor.entry, new Date(now))) return "closed";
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
  const rankPairs = pairs as { ballotId: string; entryId: string }[];
  const rankFloorMs = await watchFloorForEntries(rankPairs.map((pair) => pair.entryId));
  if (!setWatchAllows(rankPairs, cookies, userId, watchSecret(), now, rankFloorMs)) return "rejected";
  const expected = new Set(session.cards.filter((card) => card.key.startsWith("b:")).map((card) => card.key.slice(2)));
  const peers = new Set(session.cards.filter((card) => card.key.startsWith("p:")).map((card) => card.key.slice(2)));
  const submitted = order.filter((token) => token.kind === "ballot");
  const closedIds = new Set<string>();
  for (const token of submitted) {
    if (expected.has(token.id)) continue;
    const row = await prisma.ballot.findFirst({
      where: { id: token.id, userId },
      select: { entry: { select: { status: true, holdReason: true, isoYear: true, isoWeek: true } } },
    });
    if (row && !ballotWeekOpen(row.entry, new Date(now))) {
      closedIds.add(token.id);
      continue;
    }
    return "rejected";
  }
  if (submitted.filter((token) => !closedIds.has(token.id)).length !== expected.size) return "rejected";
  for (const token of order) {
    if (token.kind === "ballot" && !expected.has(token.id) && !closedIds.has(token.id)) return "rejected";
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
      let freshIndex = 0;
      const rounds = new Map<string, ReturnType<typeof roundOf>>();
      for (let index = 0; index < order.length; index += 1) {
        const token = order[index]!;
        if (token.kind !== "ballot") continue;
        const place = index + 1;
        const ballot = await tx.ballot.findFirst({
          where: { id: token.id, userId },
          select: {
            status: true,
            isoYear: true,
            isoWeek: true,
            entry: { select: { status: true, holdReason: true, isoYear: true, isoWeek: true, themeId: true, category: true, sex: true } },
          },
        });
        if (!ballot) return "rejected";
        if (ballot.entry.status !== "SUBMITTED") continue;
        if (!ballotWeekOpen(ballot.entry, new Date(now))) continue;
        const round = roundOf(ballot);
        rounds.set(roundKey(round), round);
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
      for (const round of rounds.values()) await logBallotVersion(tx, { userId, round, action: "change" });
      const first = rounds.values().next().value;
      if (first) await logShiftedRounds(tx, userId, first, new Date(now), new Set(rounds.keys()));
      return "saved";
    });
  } catch {
    return "rejected";
  }
}


/** The round of a ballot for the public log: the ballot's judging week and its wave's contest. */
function roundOf(ballot: { isoYear: number; isoWeek: number; entry: { themeId: string; category: string; sex: string } }) {
  return {
    isoYear: ballot.isoYear,
    isoWeek: ballot.isoWeek,
    themeId: ballot.entry.themeId,
    category: ballot.entry.category,
    sex: ballot.entry.sex,
  };
}

function roundKey(round: ReturnType<typeof roundOf>): string {
  return `${round.isoYear}:${round.isoWeek}:${round.themeId}:${round.category}:${round.sex}`;
}

/**
 * The stack spans weeks: placing or removing one wave renumbers the judge's other sealed waves of the same
 * contest. Every other round still open whose ballot changed gets a new version, so the version opened at
 * close is the ballot as it stood (Pacote nº 4 instr. 4). Closed rounds are never versioned again.
 */
async function logShiftedRounds(
  tx: Prisma.TransactionClient,
  userId: string,
  round: ReturnType<typeof roundOf>,
  now: Date,
  done: ReadonlySet<string> = new Set([roundKey(round)]),
) {
  const weeks = await tx.ballot.findMany({
    where: { userId, status: "SEALED", entry: { themeId: round.themeId, category: round.category as CategoryCode, sex: round.sex as Sex } },
    distinct: ["isoYear", "isoWeek"],
    select: { isoYear: true, isoWeek: true },
  });
  for (const week of weeks) {
    const other = { ...round, isoYear: week.isoYear, isoWeek: week.isoWeek };
    if (done.has(roundKey(other)) || !sealWeekOpen(week, now)) continue;
    await logBallotVersion(tx, { userId, round: other, action: "change", onlyIfChanged: true });
  }
}
