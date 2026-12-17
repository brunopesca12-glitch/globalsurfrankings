import { SEASON_SLUGS } from "@/lib/catalogue";
import { CURRENT_CATEGORY_CODES } from "@/lib/comparison";
import { WEEKLY_PLACEMENTS } from "@/lib/constitution";
import { prisma } from "@/lib/db";
import { ageBand, saoPauloToday } from "@/lib/age";
import { copy } from "@/lib/i18n";
import { entryInOpenJudgingWeek, judgingHasClosed, judgingWeek, judgingWeekHasOpened, weekKey } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";
import { entryVintage } from "@/lib/seasons";
import { CREDIT_BALLOTS, bankSeason, bankSeasonKey, creditBalance, sealSeasonKey, type CreditBalance } from "@/lib/judging-credits";
import type { College } from "@/lib/median";
import { canJudgeEntry, contestKey, dutyStatusLine, resolveSeatedCollege } from "@/lib/tribunal";
import type { Prisma, PrismaClient } from "@prisma/client";

type HoldDb = Prisma.TransactionClient | PrismaClient;

/** Placements of other athletes' waves that release every wave sent in that competition week. */
export const WEEKLY_DUTY = WEEKLY_PLACEMENTS;

export { CREDIT_BALLOTS };

/**
 * Shown when this surfer has no wave they are allowed to judge.
 * The weekly duty is still three placements. An empty pool releases the waves.
 * This sentence is the operator decision for that gap.
 */
export const NO_WAVES_RELEASED = {
  en: "There are no other waves to judge right now, so your wave is released.",
  pt: "Não há outras ondas para julgar agora, então sua onda foi liberada.",
} as const;

export type DutySeal = {
  sealedAt: Date;
  own: boolean;
  /** One save can seal the same wave more than once in the list. The count is distinct waves. */
  entryId?: string;
  /** False when this seal is not a ballot the draw assigned to this judge. */
  assigned?: boolean;
};

/**
 * Sealed placements of other athletes' waves whose seal falls in this judging week.
 * Art. 17's week is Monday 00:00 through Sunday 23:59:59.999 UTC−03, the same clock as undo.
 * Repeated seals of one wave count once. A seal the draw did not assign does not count.
 */
export function placementsInWeek(
  seals: readonly DutySeal[],
  isoYear: number,
  isoWeekNumber: number,
): number {
  const key = weekKey(isoYear, isoWeekNumber);
  const waves = new Set<string>();
  let anonymous = 0;
  for (const seal of seals) {
    if (seal.own || seal.assigned === false) continue;
    const week = judgingWeek(seal.sealedAt);
    if (weekKey(week.isoYear, week.isoWeek) !== key) continue;
    if (seal.entryId) waves.add(seal.entryId);
    else anonymous += 1;
  }
  return waves.size + anonymous;
}

/** Every wave in the week stays out of the pile until the weekly duty is met. */
export function weekHeldForJudging(placedInWeek: number): boolean {
  return placedInWeek < WEEKLY_DUTY;
}

export function placementsStillRequired(placedInWeek: number): number {
  return Math.max(0, WEEKLY_DUTY - Math.max(0, Math.floor(placedInWeek)));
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
 * [d] If fewer than 3 waves from other athletes are available to judge, the duty
 * drops to the number available. No one is required to do the impossible.
 * Pages do not call this on its own. `resolveStickyHolds` keeps a wave released
 * after this cap has already hit zero.
 */
export function holdStateForWeek(placedInWeek: number, available: number): HoldState {
  const raw = placementsStillRequired(placedInWeek);
  const pool = Number.isFinite(available) ? Math.max(0, Math.floor(available)) : raw;
  const remaining = Math.min(raw, pool);
  return { held: remaining > 0, remaining, waived: raw > 0 && remaining === 0 };
}

/**
 * Annual judging bank. Every CREDIT_BALLOTS sealed ballots in the year earn one submission credit,
 * and each wave sent in that year spends one. The wave at `index` (0-based, oldest first within the
 * year) is released once `placedInYear` reaches CREDIT_BALLOTS * (index + 1). The weekly
 * "3 ballots in the same week" requirement no longer applies.
 */
export function judgmentsStillRequired(index: number, placedInYear: number): number {
  return Math.max(0, CREDIT_BALLOTS * (Math.max(0, Math.floor(index)) + 1) - Math.max(0, Math.floor(placedInYear)));
}

/** Sticky replay passes the wave's position in the year. The cap on judgeable waves still applies. */
export function holdStateForWave(index: number, placedInYear: number, available: number): HoldState {
  const raw = judgmentsStillRequired(index, placedInYear);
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
 * Someone with no wave this week does not get the pile phrase.
 */
export function judgingDutyLine(
  input: {
    remaining: number;
    waived: boolean;
    hasWave?: boolean;
    sealed?: number;
    /** Used only to tell a not-yet-opened judging week from an open week with no wave. */
    entries?: readonly { isoYear: number; isoWeek: number }[];
    now?: Date;
  },
  locale: "en" | "pt",
): string {
  if (input.waived) return NO_WAVES_RELEASED[locale];
  if (input.hasWave === false && input.remaining <= 0) return weekPlacementProgress(input.sealed ?? 0, locale);
  const now = input.now ?? new Date();
  const waitingToOpen = (input.entries ?? []).some(
    (entry) => !judgingWeekHasOpened(entry.isoYear, entry.isoWeek, now),
  );
  if (input.hasWave === false && input.remaining >= WEEKLY_DUTY && waitingToOpen) return copy(locale).countsFromMonday;
  return dutyStatusLine(input.remaining, locale);
}

/**
 * The ballot screen (/judge/ballot) shows the "X of 3" duty counter only to a judge whose own wave
 * is held this week. A held wave means the capped duty still owed is above zero (holdStateForWeek:
 * held = remaining > 0). With no held wave the counter is not shown; "N of 8 waiting" stays.
 */
export function ballotScreenDutyCounter(line: string, dutyRemaining: number, waived = false): string {
  // The empty-pool release sentence is not a counter: it stays exactly as before.
  if (waived) return line;
  return dutyRemaining > 0 ? line : "";
}

/** Placements this judge has sealed in the open week. Not a completed duty. */
export function weekPlacementProgress(sealed: number, locale: "en" | "pt"): string {
  const placed = Math.max(0, Math.min(WEEKLY_DUTY, Math.floor(Number.isFinite(sealed) ? sealed : 0)));
  return locale === "pt" ? `${placed} de 3` : `${placed} of 3`;
}

export const SUBMIT_MY_WAVE = {
  en: "Submit my wave",
  pt: "Enviar minha onda",
} as const;

/** Header badge and the judge-screen count. Both read `pending`. */
export function shownJudgeCount(input: { pending: number }): number {
  return input.pending;
}

/**
 * True when one of these waves belongs to the judging week that is open now.
 * A Friday wave is still that week on Saturday and Sunday. The submission clock has already rolled.
 */
export function hasEntryThisWeek(
  entries: readonly { isoYear: number; isoWeek: number }[],
  now = new Date(),
): boolean {
  return entries.some((entry) => entryInOpenJudgingWeek(entry, now));
}

/**
 * Header badge and the judge footer. While a hold is outstanding, the number is
 * the capped duty. Once that duty is clear, it is the open draw.
 */
export function agreedDutyPending(input: { remaining: number; waived: boolean; openBallots: number }): number {
  if (input.waived || input.remaining > 0) return input.remaining;
  return input.openBallots;
}

/**
 * The my-waves label and countdown. Quorum copy stays in lib/receipt.ts.
 * `hasWave` is a wave in this competition week. Without one, 3 of 3 stays a count.
 */
export function judgingHoldCopy(
  remaining: number,
  locale: "en" | "pt",
  waived = false,
  hasWave = true,
): { label: string | null; counter: string } {
  if (waived) {
    return { label: null, counter: judgingDutyLine({ remaining: 0, waived: true }, locale) };
  }
  const placed = Math.max(0, Math.min(WEEKLY_DUTY, WEEKLY_DUTY - remaining));
  if (placed >= WEEKLY_DUTY) {
    const count = locale === "pt" ? "3 de 3" : "3 of 3";
    const pile = locale === "pt" ? "3 de 3 — sua onda entrou" : "3 of 3 — your wave is in";
    return { label: null, counter: hasWave ? pile : count };
  }
  const still = Math.max(0, WEEKLY_DUTY - placed);
  const counter = locale === "pt" ? `${placed} de 3` : `${placed} of 3`;
  if (locale === "pt") {
    const noun = still === 1 ? "onda" : "ondas";
    return { label: `Retida até você julgar ${still} ${noun} (${placed} de 3)`, counter };
  }
  const noun = still === 1 ? "wave" : "waves";
  return { label: `Held until you judge ${still} ${noun} (${placed} of 3 done)`, counter };
}

/**
 * The number on one wave's card. Hold and verdict stay on `remaining`.
 * Before that wave's judging week opens, the draw offers no ballot for it, so the card
 * has no duty count. After the week closes, the count stays where that week left it
 * and the judge link is not shown. Seals from another judging week are not part of this count.
 */
export function waveDutyCounter(input: {
  isoYear: number;
  isoWeek: number;
  remaining: number;
  waived: boolean;
  hasWave?: boolean;
  locale: "en" | "pt";
  now?: Date;
}): { label: string | null; counter: string; countsFromMonday: boolean; closed: boolean } {
  const now = input.now ?? new Date();
  if (judgingHasClosed(input.isoYear, input.isoWeek, now)) {
    const held = judgingHoldCopy(input.remaining, input.locale, input.waived, input.hasWave ?? true);
    return { label: null, counter: held.counter, countsFromMonday: false, closed: true };
  }
  if (!judgingWeekHasOpened(input.isoYear, input.isoWeek, now)) {
    return { label: null, counter: "", countsFromMonday: true, closed: false };
  }
  return {
    ...judgingHoldCopy(input.remaining, input.locale, input.waived, input.hasWave ?? true),
    countsFromMonday: false,
    closed: false,
  };
}

export type WeekWave = { id: string; isoYear: number; isoWeek: number };

/**
 * A number applies to every wave. A map is placements keyed by `weekKey`.
 * Three placements in a wave's own competition week release every wave from that week.
 */
export function heldSubmissionIds(
  waves: readonly WeekWave[],
  placed: number | ReadonlyMap<string, number>,
  available = Number.POSITIVE_INFINITY,
): Set<string> {
  const held = new Set<string>();
  for (const wave of waves) {
    const count = typeof placed === "number" ? placed : (placed.get(weekKey(wave.isoYear, wave.isoWeek)) ?? 0);
    if (holdStateForWeek(count, available).held) held.add(wave.id);
  }
  return held;
}

/** Sealed placements of other athletes, keyed by the competition week of the seal. */
export async function sealedPlacementsByWeek(
  db: HoldDb,
  userIds: readonly string[],
): Promise<Map<string, Map<string, number>>> {
  const counts = new Map<string, Map<string, number>>();
  if (userIds.length === 0) return counts;
  const sealed = await db.ballot.findMany({
    where: { userId: { in: [...userIds] }, status: "SEALED", sealedAt: { not: null } },
    select: { userId: true, sealedAt: true, entryId: true, entry: { select: { athlete: { select: { userId: true } } } } },
  });
  const seen = new Map<string, Set<string>>();
  for (const ballot of sealed) {
    if (!ballot.sealedAt || ballot.entry.athlete.userId === ballot.userId) continue;
    const week = judgingWeek(ballot.sealedAt);
    const key = weekKey(week.isoYear, week.isoWeek);
    const seenKey = `${ballot.userId}:${key}`;
    const waves = seen.get(seenKey) ?? new Set<string>();
    if (waves.has(ballot.entryId)) continue;
    waves.add(ballot.entryId);
    seen.set(seenKey, waves);
    const byWeek = counts.get(ballot.userId) ?? new Map<string, number>();
    byWeek.set(key, waves.size);
    counts.set(ballot.userId, byWeek);
  }
  return counts;
}

export type StickyWave = { id: string; createdAt: number; contest: string };
export type StickyContest = { contest: string; createdAt: number };
export type StickyPoolWave = {
  id: string;
  createdAt: number;
  athleteId: string;
  contest: string;
  /** When set, the wave counts only while its week is the open judging week. Omitted waves stay in the count. */
  isoYear?: number;
  isoWeek?: number;
};
export type StickySeal = {
  entryId: string;
  sealedAt: number;
  /** False when the draw did not assign this ballot. Omitted seals count. */
  counts?: boolean;
};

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

  const seals = countedSeals(input.seals);
  const late = lateContests(input.ownContests, input.pool, input.judgeAthleteId);
  const times = eventTimes(waves, input.pool, seals);
  const released = new Set<string>();
  for (const time of times) {
    const sealedIds = sealedEntryIds(seals, time);
    const cap = cappedAvailable(input, time, late, sealedIds);
    const sealed = sealedIds.size;
    waves.forEach((wave, index) => {
      if (released.has(wave.id) || wave.createdAt > time) return;
      if (!holdStateForWave(index, sealed, cap).held) released.add(wave.id);
    });
  }

  const sealedNow = new Set(seals.map((seal) => seal.entryId));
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

/**
 * The judging bank for one surfer in the season that contains `now` (lib/seasons.ts seasonOn).
 * Balance = floor(counted sealed ballots in the season / 3) minus waves already sent in the season.
 * Computed from existing rows: no stored counter, no schema field. It resets with each new season.
 */
export async function judgingCreditsForUser(
  db: HoldDb,
  userId: string,
  now: Date = new Date(),
): Promise<CreditBalance> {
  const data = await loadStickyHoldData(db, [userId]);
  const key = bankSeasonKey(bankSeason(now));
  return creditBalance({
    sealed: (key != null && data.sealedBySeason.get(userId)?.get(key)) || 0,
    sent: (key != null && data.sentBySeason.get(userId)?.get(key)) || 0,
  });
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

function countedSeals(seals: readonly StickySeal[]): StickySeal[] {
  return seals.filter((seal) => seal.counts !== false);
}

function sealedEntryIds(seals: readonly StickySeal[], time: number): Set<string> {
  const ids = new Set<string>();
  for (const seal of seals) {
    if (seal.sealedAt <= time) ids.add(seal.entryId);
  }
  return ids;
}

/** A dated wave counts only in the open judging week, the same helper the draw uses. An undated wave stays in the count. */
function availableThisOpenWeek(wave: StickyPoolWave, now: Date): boolean {
  if (typeof wave.isoYear !== "number" || typeof wave.isoWeek !== "number") return true;
  return entryInOpenJudgingWeek({ isoYear: wave.isoYear, isoWeek: wave.isoWeek }, now);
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
  const openNow = appNow();
  let available = 0;
  for (const wave of input.pool) {
    if (wave.createdAt > time || sealedIds.has(wave.id) || !availableThisOpenWeek(wave, openNow)) continue;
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
  return (await loadStickyHoldData(db, userIds)).states;
}

type StickyHoldData = {
  states: Map<string, Map<string, HoldState>>;
  /** Distinct counted sealed ballots per user and season (bankSeasonKey). */
  sealedBySeason: Map<string, Map<string, number>>;
  /** Waves sent (SUBMITTED or PLACED) per user and season (bankSeasonKey). */
  sentBySeason: Map<string, Map<string, number>>;
};

async function loadStickyHoldData(db: HoldDb, userIds: readonly string[]): Promise<StickyHoldData> {
  const states = new Map<string, Map<string, HoldState>>();
  const sealedBySeason = new Map<string, Map<string, number>>();
  const sentBySeason = new Map<string, Map<string, number>>();
  if (userIds.length === 0) return { states, sealedBySeason, sentBySeason };

  const season = await db.season.findUnique({
    where: { vintage: entryVintage(saoPauloToday()) },
    select: { id: true },
  });
  const seasonIds = season ? [season.id] : [];
  // Same open judging week as lib/judge-queue.ts. Closed weeks are not waves anyone can judge now.
  const openWeekNow = appNow();
  const openWeek = judgingWeek(openWeekNow);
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
        isoYear: true,
        isoWeek: true,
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
        isoYear: openWeek.isoYear,
        isoWeek: openWeek.isoWeek,
        category: { in: [...CURRENT_CATEGORY_CODES] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: { id: true, createdAt: true, athleteId: true, themeId: true, category: true, sex: true, isoYear: true, isoWeek: true },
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
        createdAt: true,
        isoYear: true,
        isoWeek: true,
        entry: {
          select: {
            athleteId: true,
            themeId: true,
            category: true,
            sex: true,
            isoYear: true,
            isoWeek: true,
            athlete: { select: { userId: true } },
          },
        },
      },
    }),
  ]);

  const today = saoPauloToday();
  const wavesByUser = new Map<string, (StickyWave & { week: string | null })[]>();
  for (const wave of waves) {
    const list = wavesByUser.get(wave.athlete.userId) ?? [];
    list.push({
      id: wave.id,
      createdAt: wave.createdAt.getTime(),
      contest: contestKey(wave),
      week: bankSeasonKey(bankSeason(wave.createdAt)),
    });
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
  const sealsByUser = new Map<string, (StickySeal & { week: string | null; contest: string; athleteId: string; drawn: boolean })[]>();
  for (const ballot of sealed) {
    if (ballot.entry.athlete.userId === ballot.userId) continue;
    const list = sealsByUser.get(ballot.userId) ?? [];
    list.push({
      entryId: ballot.entryId,
      sealedAt: ballot.sealedAt?.getTime() ?? 0,
      // A seal without sealedAt is placed by when its ballot was drawn.
      week: sealSeasonKey(ballot.sealedAt ?? ballot.createdAt),
      contest: contestKey(ballot.entry),
      athleteId: ballot.entry.athleteId,
      drawn: ballot.isoYear === ballot.entry.isoYear && ballot.isoWeek === ballot.entry.isoWeek,
    });
    sealsByUser.set(ballot.userId, list);
  }
  const pool: StickyPoolWave[] = submitted
    .filter((entry) => entryInOpenJudgingWeek(entry, openWeekNow))
    .map((entry) => ({
      id: entry.id,
      createdAt: entry.createdAt.getTime(),
      athleteId: entry.athleteId,
      contest: contestKey(entry),
      isoYear: entry.isoYear,
      isoWeek: entry.isoWeek,
    }));

  for (const user of users) {
    const ownWaves = wavesByUser.get(user.id) ?? [];
    const canJudge = canBeGivenABallot(user, enteredByUser.has(user.id), today);
    const forbidden = new Set((contestsByUser.get(user.id) ?? []).map((row) => row.contest));
    const judgeAthleteId = user.athlete?.id ?? null;
    const seals = (sealsByUser.get(user.id) ?? []).map((seal) => ({
      ...seal,
      counts:
        seal.drawn &&
        canJudgeEntry({
          judgeAthleteId,
          entryAthleteId: seal.athleteId,
          contest: seal.contest,
          forbidden,
        }),
    }));
    // Season bank: one group per season, not per week.
    const bySeason = new Map<string, StickyWave[]>();
    for (const wave of ownWaves) {
      const list = bySeason.get(wave.week ?? "") ?? [];
      list.push(wave);
      bySeason.set(wave.week ?? "", list);
    }
    const merged = new Map<string, HoldState>();
    const sent = new Map<string, number>();
    for (const [key, seasonWaves] of bySeason) sent.set(key, seasonWaves.length);
    sentBySeason.set(user.id, sent);
    const sealedSeasons = new Map<string, Set<string>>();
    for (const seal of seals) {
      if (seal.counts === false || seal.week == null) continue;
      const ids = sealedSeasons.get(seal.week) ?? new Set<string>();
      ids.add(seal.entryId);
      sealedSeasons.set(seal.week, ids);
    }
    sealedBySeason.set(user.id, new Map([...sealedSeasons].map(([key, ids]) => [key, ids.size])));
    for (const [key, weekWaves] of bySeason) {
      const part = resolveStickyHolds({
        ownWaves: weekWaves,
        ownContests: contestsByUser.get(user.id) ?? [],
        pool: canJudge ? pool : [],
        seals: seals.filter((seal) => seal.week === key),
        judgeAthleteId: user.athlete?.id ?? null,
      });
      for (const [id, state] of part) merged.set(id, state);
    }
    states.set(user.id, merged);
  }
  return { states, sealedBySeason, sentBySeason };
}

function canBeGivenABallot(
  user: {
    role: "ATHLETE" | "ADMIN";
    accountStatus: string;
    collegeOverride: College | null;
    signedUpMinor: boolean;
    birthDate: Date | null;
    seats: { college: string }[];
    athlete: { id: string; birthDate: Date } | null;
  },
  enteredThisSeason: boolean,
  today: string,
): boolean {
  if (user.accountStatus === "PENDING_GUARDIAN") return false;
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor || (birth != null && ageBand(birth.toISOString().slice(0, 10), today) !== "18+");
  const college = resolveSeatedCollege({
    role: user.role,
    seats: user.seats,
    athleteId: user.athlete?.id ?? null,
    chamberAthleteIds: new Set(),
    enteredAthleteIds: enteredThisSeason && user.athlete ? new Set([user.athlete.id]) : new Set(),
    override: user.collegeOverride,
    minor,
  });
  return college != null;
}
