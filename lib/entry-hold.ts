import { SEASON_SLUGS } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { ageBand, saoPauloToday } from "@/lib/age";
import { entryVintage } from "@/lib/seasons";
import { canJudgeEntry, contestKey, dutyStatusLine, resolveCollege } from "@/lib/tribunal";
import type { Prisma, PrismaClient } from "@prisma/client";

type HoldDb = Prisma.TransactionClient | PrismaClient;

/** Three sealed ballots on other people's waves release one of this surfer's waves. */
export const JUDGMENTS_PER_WAVE = 3;

/**
 * Shown when this surfer has no wave they are allowed to judge.
 * The judges page still states the three-judgment hold with no empty-pool exception.
 * This sentence is the operator decision for that gap.
 */
export const NO_WAVES_RELEASED = {
  en: "There are no other waves to judge right now, so your wave is released.",
  pt: "Não há outras ondas para julgar agora, então sua onda foi liberada.",
} as const;

/**
 * Oldest submissions release first.
 * Wave 0 needs 3 sealed ballots, wave 1 needs 6, and so on.
 * A sealed ballot is one judgment. The weekly draw of 8 is not this quota.
 */
export function waveHeldForJudging(index: number, sealedJudgments: number): boolean {
  if (index < 0) return true;
  return sealedJudgments < (index + 1) * JUDGMENTS_PER_WAVE;
}

/** Judgments still required before this wave, oldest first, leaves the hold. */
export function judgmentsStillRequired(index: number, sealedJudgments: number): number {
  if (index < 0) return JUDGMENTS_PER_WAVE;
  return Math.max(0, (index + 1) * JUDGMENTS_PER_WAVE - sealedJudgments);
}

/** The hold line goes to the judge home. /pt/judge redirects to /judge. */
export function judgingHoldHref(locale: "en" | "pt"): "/judge" | "/pt/judge" {
  return locale === "pt" ? "/pt/judge" : "/judge";
}

export type HoldState = { held: boolean; remaining: number; waived: boolean };

/**
 * Cap the judgments still owed by the waves this surfer can still seal.
 * `available` is that surfer's own pool. Other people's ballots do not change it.
 * An infinite pool leaves the three-judgment quota unchanged.
 * Pages do not call this on its own. `resolveStickyHolds` keeps a wave released
 * after this cap has already hit zero.
 */
export function holdStateForWave(index: number, sealedJudgments: number, available: number): HoldState {
  const raw = judgmentsStillRequired(index, sealedJudgments);
  const pool = Number.isFinite(available) ? Math.max(0, Math.floor(available)) : raw;
  const remaining = Math.min(raw, pool);
  return { held: remaining > 0, remaining, waived: raw > 0 && remaining === 0 };
}

/** Page-level duty. A wave that is still held wins over the empty-pool sentence. */
export function summarizeDuty(states: Iterable<HoldState>): { remaining: number; waived: boolean } {
  let remaining = 0;
  let waived = false;
  for (const state of states) {
    if (state.remaining > remaining) remaining = state.remaining;
    if (state.waived) waived = true;
  }
  if (remaining > 0) waived = false;
  return { remaining, waived };
}

/**
 * One sentence for /profile, /my-waves, and /judge.
 * An empty pool uses the release sentence. Otherwise the existing duty line.
 */
export function judgingDutyLine(
  input: { remaining: number; waived: boolean },
  locale: "en" | "pt",
): string {
  if (input.waived) return NO_WAVES_RELEASED[locale];
  return dutyStatusLine(input.remaining, locale);
}

/**
 * Header badge and the judge footer. While a hold is outstanding, the number is
 * the capped duty. Once that duty is clear, it is the open draw.
 */
export function agreedDutyPending(input: { remaining: number; waived: boolean; openBallots: number }): number {
  if (input.waived || input.remaining > 0) return input.remaining;
  return input.openBallots;
}

/** The my-waves label and countdown. Quorum copy stays in lib/receipt.ts. */
export function judgingHoldCopy(
  remaining: number,
  locale: "en" | "pt",
  waived = false,
): { label: string | null; counter: string } {
  if (waived) {
    return { label: null, counter: judgingDutyLine({ remaining: 0, waived: true }, locale) };
  }
  if (remaining <= 0) {
    return { label: null, counter: locale === "pt" ? "Sua onda entrou." : "Your wave is in." };
  }
  const label = locale === "pt" ? "Retida até julgar." : "Held until you judge.";
  const counter =
    remaining === 1
      ? locale === "pt"
        ? "Falta 1."
        : "1 left."
      : locale === "pt"
        ? `Faltam ${remaining}.`
        : `${remaining} left.`;
  return { label, counter };
}

export function heldSubmissionIds<T extends { id: string }>(
  submissionsOldestFirst: readonly T[],
  sealedJudgments: number,
  available = Number.POSITIVE_INFINITY,
): Set<string> {
  const held = new Set<string>();
  submissionsOldestFirst.forEach((entry, index) => {
    if (holdStateForWave(index, sealedJudgments, available).held) held.add(entry.id);
  });
  return held;
}

/** Sealed ballots this person cast on someone else's wave. One ballot is one judgment. */
export async function sealedJudgmentCounts(db: HoldDb, userIds: readonly string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (userIds.length === 0) return counts;
  const sealed = await db.ballot.findMany({
    where: { userId: { in: [...userIds] }, status: "SEALED" },
    select: { userId: true, entry: { select: { athlete: { select: { userId: true } } } } },
  });
  for (const ballot of sealed) {
    if (ballot.entry.athlete.userId === ballot.userId) continue;
    counts.set(ballot.userId, (counts.get(ballot.userId) ?? 0) + 1);
  }
  return counts;
}

export type StickyWave = { id: string; createdAt: number; contest: string };
export type StickyContest = { contest: string; createdAt: number };
export type StickyPoolWave = { id: string; createdAt: number; athleteId: string; contest: string };
export type StickySeal = { entryId: string; sealedAt: number };

/**
 * Hold states from waves, contests, and seals that already exist.
 * A wave that reaches remaining 0 stays there. A later judgeable wave does not
 * put it back on the hold.
 *
 * `available` ignores the surfer's own waves and every modality-and-division
 * they entered, same as the draw. One exception: a contest they entered after
 * they already had a wave, when someone else's wave there was already
 * judgeable. That wave stays in the count so the new entry cannot make
 * `min(required, available)` zero. While another wave is still judgeable, the
 * cap uses only waves the draw can offer.
 */
export function resolveStickyHolds(input: {
  ownWaves: readonly StickyWave[];
  ownContests: readonly StickyContest[];
  pool: readonly StickyPoolWave[];
  seals: readonly StickySeal[];
  judgeAthleteId: string | null;
}): Map<string, HoldState> {
  const waves = [...input.ownWaves].sort((a, b) => a.createdAt - b.createdAt);
  const states = new Map<string, HoldState>();
  if (waves.length === 0) return states;

  const late = lateContests(input.ownContests, input.pool, input.judgeAthleteId);
  const times = eventTimes(waves, input.pool, input.seals);
  const released = new Set<string>();
  for (const time of times) {
    const sealedIds = sealedEntryIds(input.seals, time);
    const cap = cappedAvailable(input, time, late, sealedIds);
    const sealed = sealedIds.size;
    waves.forEach((wave, index) => {
      if (released.has(wave.id) || wave.createdAt > time) return;
      if (!holdStateForWave(index, sealed, cap).held) released.add(wave.id);
    });
  }

  const sealedNow = new Set(input.seals.map((seal) => seal.entryId));
  const realNow = countAvailable(input, Number.POSITIVE_INFINITY, late, true, sealedNow);
  waves.forEach((wave, index) => {
    if (!released.has(wave.id)) {
      const cap = cappedAvailable(input, Number.POSITIVE_INFINITY, late, sealedNow);
      states.set(wave.id, holdStateForWave(index, sealedNow.size, cap));
      return;
    }
    const raw = judgmentsStillRequired(index, sealedNow.size);
    states.set(wave.id, { held: false, remaining: 0, waived: raw > 0 && realNow === 0 });
  });
  return states;
}

export async function judgingHoldByEntry(
  db: HoldDb,
  userId: string,
): Promise<Map<string, HoldState>> {
  const states = await loadStickyHoldStates(db, [userId]);
  return states.get(userId) ?? new Map();
}

/** The surfer's capped duty, from the same states as the hold and the ranking filter. */
export async function judgingDutyForUser(
  db: HoldDb,
  userId: string,
): Promise<{ remaining: number; waived: boolean }> {
  const states = await judgingHoldByEntry(db, userId);
  return summarizeDuty(states.values());
}

export async function loadHeldSubmissionIds(db: HoldDb = prisma, userIds: readonly string[]): Promise<Set<string>> {
  const held = new Set<string>();
  if (userIds.length === 0) return held;
  const states = await loadStickyHoldStates(db, userIds);
  for (const byWave of states.values()) {
    for (const [id, state] of byWave) {
      if (state.held) held.add(id);
    }
  }
  return held;
}

/**
 * A contest entered after this surfer already had a wave, when someone else's
 * wave in that contest was already one they could judge. That entry must not
 * be what empties `available`.
 */
function lateContests(
  ownContests: readonly StickyContest[],
  pool: readonly StickyPoolWave[],
  judgeAthleteId: string | null,
): Set<string> {
  const sorted = [...ownContests].sort(
    (a, b) => a.createdAt - b.createdAt || (a.contest < b.contest ? -1 : a.contest > b.contest ? 1 : 0),
  );
  const blocking = new Set<string>();
  const late = new Set<string>();
  let prior = false;
  for (const entry of sorted) {
    if (blocking.has(entry.contest) || late.has(entry.contest)) {
      prior = true;
      continue;
    }
    const alreadyJudgeable =
      prior &&
      pool.some(
        (wave) =>
          wave.createdAt < entry.createdAt &&
          wave.contest === entry.contest &&
          canJudgeEntry({
            judgeAthleteId,
            entryAthleteId: wave.athleteId,
            contest: wave.contest,
            forbidden: blocking,
          }),
      );
    if (alreadyJudgeable) late.add(entry.contest);
    else blocking.add(entry.contest);
    prior = true;
  }
  return late;
}

function eventTimes(
  waves: readonly StickyWave[],
  pool: readonly StickyPoolWave[],
  seals: readonly StickySeal[],
): number[] {
  const times = new Set<number>([Number.POSITIVE_INFINITY]);
  for (const wave of waves) times.add(wave.createdAt);
  for (const wave of pool) times.add(wave.createdAt);
  for (const seal of seals) times.add(seal.sealedAt);
  return [...times].sort((a, b) => a - b);
}

function sealedEntryIds(seals: readonly StickySeal[], time: number): Set<string> {
  const ids = new Set<string>();
  for (const seal of seals) {
    if (seal.sealedAt <= time) ids.add(seal.entryId);
  }
  return ids;
}

/** `blockLate` false keeps a previously judgeable wave in the count after the surfer enters its contest. */
function countAvailable(
  input: {
    ownContests: readonly StickyContest[];
    pool: readonly StickyPoolWave[];
    judgeAthleteId: string | null;
  },
  time: number,
  late: ReadonlySet<string>,
  blockLate: boolean,
  sealedIds: ReadonlySet<string>,
): number {
  const forbidden = new Set<string>();
  for (const entry of input.ownContests) {
    if (entry.createdAt > time) continue;
    if (!blockLate && late.has(entry.contest)) continue;
    forbidden.add(entry.contest);
  }
  let available = 0;
  for (const wave of input.pool) {
    if (wave.createdAt > time || sealedIds.has(wave.id)) continue;
    if (
      canJudgeEntry({
        judgeAthleteId: input.judgeAthleteId,
        entryAthleteId: wave.athleteId,
        contest: wave.contest,
        forbidden,
      })
    ) {
      available += 1;
    }
  }
  return available;
}

/**
 * While a real judgeable wave exists, the cap uses only that. When the only
 * waves left are ones a late entry made illegal, they stay in the cap so
 * `min(required, available)` does not become zero.
 */
function cappedAvailable(
  input: {
    ownContests: readonly StickyContest[];
    pool: readonly StickyPoolWave[];
    judgeAthleteId: string | null;
  },
  time: number,
  late: ReadonlySet<string>,
  sealedIds: ReadonlySet<string>,
): number {
  const real = countAvailable(input, time, late, true, sealedIds);
  if (real > 0) return real;
  return countAvailable(input, time, late, false, sealedIds);
}

async function loadStickyHoldStates(
  db: HoldDb,
  userIds: readonly string[],
): Promise<Map<string, Map<string, HoldState>>> {
  const states = new Map<string, Map<string, HoldState>>();
  if (userIds.length === 0) return states;

  const season = await db.season.findUnique({
    where: { vintage: entryVintage(saoPauloToday()) },
    select: { id: true },
  });
  const seasonIds = season ? [season.id] : [];
  const [users, waves, submitted, ownEntries, sealed] = await Promise.all([
    db.user.findMany({
      where: { id: { in: [...userIds] } },
      select: {
        id: true,
        role: true,
        accountStatus: true,
        collegeOverride: true,
        signedUpMinor: true,
        birthDate: true,
        seats: { select: { college: true } },
        athlete: { select: { id: true, birthDate: true } },
      },
    }),
    db.entry.findMany({
      where: { athlete: { userId: { in: [...userIds] } }, status: { in: ["SUBMITTED", "PLACED"] } },
      select: {
        id: true,
        createdAt: true,
        themeId: true,
        category: true,
        sex: true,
        athlete: { select: { userId: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.entry.findMany({
      where: {
        seasonId: { in: seasonIds },
        status: "SUBMITTED",
        category: { in: ["OPEN", "MASTERS_40"] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: { id: true, createdAt: true, athleteId: true, themeId: true, category: true, sex: true },
    }),
    db.entry.findMany({
      where: { seasonId: { in: seasonIds }, athlete: { userId: { in: [...userIds] } } },
      select: {
        createdAt: true,
        themeId: true,
        category: true,
        sex: true,
        athlete: { select: { userId: true } },
      },
    }),
    db.ballot.findMany({
      where: { userId: { in: [...userIds] }, status: "SEALED" },
      select: {
        userId: true,
        entryId: true,
        sealedAt: true,
        entry: { select: { athlete: { select: { userId: true } } } },
      },
    }),
  ]);

  const today = saoPauloToday();
  const wavesByUser = new Map<string, StickyWave[]>();
  for (const wave of waves) {
    const list = wavesByUser.get(wave.athlete.userId) ?? [];
    list.push({ id: wave.id, createdAt: wave.createdAt.getTime(), contest: contestKey(wave) });
    wavesByUser.set(wave.athlete.userId, list);
  }
  const contestsByUser = new Map<string, StickyContest[]>();
  const enteredByUser = new Set<string>();
  for (const entry of ownEntries) {
    enteredByUser.add(entry.athlete.userId);
    const list = contestsByUser.get(entry.athlete.userId) ?? [];
    list.push({ contest: contestKey(entry), createdAt: entry.createdAt.getTime() });
    contestsByUser.set(entry.athlete.userId, list);
  }
  const sealsByUser = new Map<string, StickySeal[]>();
  for (const ballot of sealed) {
    if (ballot.entry.athlete.userId === ballot.userId) continue;
    const list = sealsByUser.get(ballot.userId) ?? [];
    list.push({ entryId: ballot.entryId, sealedAt: ballot.sealedAt?.getTime() ?? 0 });
    sealsByUser.set(ballot.userId, list);
  }
  const pool: StickyPoolWave[] = submitted.map((entry) => ({
    id: entry.id,
    createdAt: entry.createdAt.getTime(),
    athleteId: entry.athleteId,
    contest: contestKey(entry),
  }));

  for (const user of users) {
    const ownWaves = wavesByUser.get(user.id) ?? [];
    const canJudge = canBeGivenABallot(user, enteredByUser.has(user.id), today);
    states.set(
      user.id,
      resolveStickyHolds({
        ownWaves,
        ownContests: contestsByUser.get(user.id) ?? [],
        pool: canJudge ? pool : [],
        seals: sealsByUser.get(user.id) ?? [],
        judgeAthleteId: user.athlete?.id ?? null,
      }),
    );
  }
  return states;
}

function canBeGivenABallot(
  user: {
    role: "ATHLETE" | "ADMIN";
    accountStatus: string;
    collegeOverride: "CHAMBER" | "RANKED" | "ATHLETES" | "UPPER" | "PUBLIC" | null;
    signedUpMinor: boolean;
    birthDate: Date | null;
    seats: { college: string }[];
    athlete: { birthDate: Date } | null;
  },
  enteredThisSeason: boolean,
  today: string,
): boolean {
  if (user.accountStatus === "PENDING_GUARDIAN") return false;
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor || (birth != null && ageBand(birth.toISOString().slice(0, 10), today) !== "18+");
  const college = resolveCollege({
    role: user.role,
    seatedChamber: user.seats.some((seat) => seat.college === "CHAMBER"),
    seatedRanked: user.seats.some((seat) => seat.college === "RANKED"),
    upper: false,
    enteredThisSeason,
    override: user.collegeOverride,
    hasAthlete: user.athlete != null,
    minor,
  });
  return college != null;
}
