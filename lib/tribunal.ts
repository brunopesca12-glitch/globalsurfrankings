import { CHAMBER_FRACTION } from "@/lib/constitution";
import {
  COLLEGES,
  collegeSeat,
  compareRankedWaves,
  medianCollegePlace,
  type College,
  type CollegeBallot,
} from "@/lib/median";

export type { College };

export type ManualCollege = "LEGENDS" | "PROFESSIONALS";

/**
 * One person, one college. A lifetime or credential seat outranks a table seat.
 * Chamber is a subset of athletes who have a wave, and Ranked is every such athlete.
 */
export const SEAT_PRECEDENCE = ["LEGENDS", "PROFESSIONALS", "CHAMBER", "RANKED", "PUBLIC"] as const;

export const COLLEGE_PUBLIC_LABEL: Record<College, string> = {
  LEGENDS: "Legends",
  PROFESSIONALS: "Professionals",
  CHAMBER: "Chamber",
  RANKED: "Ranked",
  PUBLIC: "Public",
};

export const COLLEGE_SEAT_LABEL: Record<College, string> = {
  LEGENDS: "Legends",
  PROFESSIONALS: "Professionals",
  CHAMBER: "Chamber",
  RANKED: "Ranked",
  PUBLIC: "Public",
};

/** Professionals and Legends share the 6% judging fee, 3% each. The other colleges are not paid. */
export function isPaidCollege(college: College): boolean {
  return college === "LEGENDS" || college === "PROFESSIONALS";
}

export function isManualCollege(value: string): value is ManualCollege {
  return value === "LEGENDS" || value === "PROFESSIONALS";
}

export function resolveCollege(input: {
  role: "ATHLETE" | "ADMIN";
  seatedLegends: boolean;
  seatedProfessionals: boolean;
  /** Current top 20% of a modality season table. */
  chamber: boolean;
  /** Submitted a wave in the current season. */
  ranked: boolean;
  /** Desk override. Wins over every automatic claim, including no claim. */
  override?: College | null;
  /** A verified athlete profile. Public does not require one. */
  hasAthlete?: boolean;
  /**
   * Under 18. A minor who sits in Professionals or Legends is seated like any other member.
   * Only Biggest Paddle-In Wave is closed to minors.
   */
  minor?: boolean;
}): College | null {
  if (input.override) return input.override;
  if (input.seatedLegends) return "LEGENDS";
  if (input.seatedProfessionals) return "PROFESSIONALS";
  if (input.role === "ADMIN") return null;
  if (input.chamber) return "CHAMBER";
  if (input.ranked) return "RANKED";
  return "PUBLIC";
}

export function resolveSeatedCollege(input: {
  role: "ATHLETE" | "ADMIN";
  seats: readonly { college: string }[];
  athleteId: string | null;
  chamberAthleteIds: ReadonlySet<string>;
  enteredAthleteIds: ReadonlySet<string>;
  override?: College | null;
  minor?: boolean;
}): College | null {
  return resolveCollege({
    role: input.role,
    seatedLegends: input.seats.some((seat) => seat.college === "LEGENDS"),
    seatedProfessionals: input.seats.some((seat) => seat.college === "PROFESSIONALS"),
    chamber: input.athleteId != null && input.chamberAthleteIds.has(input.athleteId),
    ranked: input.athleteId != null && input.enteredAthleteIds.has(input.athleteId),
    override: input.override,
    hasAthlete: input.athleteId != null,
    minor: input.minor,
  });
}

export type ContestSlot = { themeId: string; category: string; sex: string };

/** Modality plus the exact division. A hashtag is not part of the key. */
export function contestKey(slot: ContestSlot): string {
  return `${slot.themeId}:${slot.category}:${slot.sex}`;
}

/**
 * Contests this athlete entered in the season. The profile's category and sex,
 * and a club, do not add a block.
 */
export function forbiddenContests(
  athleteId: string | null,
  slots: ReadonlyMap<string, readonly ContestSlot[]>,
): Set<string> {
  const keys = new Set<string>();
  if (!athleteId) return keys;
  for (const slot of slots.get(athleteId) ?? []) keys.add(contestKey(slot));
  return keys;
}

export function canJudgeEntry(input: {
  judgeAthleteId: string | null;
  entryAthleteId: string;
  contest: string;
  forbidden: ReadonlySet<string>;
}): boolean {
  if (input.judgeAthleteId != null && input.judgeAthleteId === input.entryAthleteId) return false;
  return !input.forbidden.has(input.contest);
}

/** Athletes in the top slice. Zero athletes is an empty chamber. One athlete is the minimum. */
export function chamberCutoff(count: number): number {
  if (!Number.isInteger(count) || count <= 0) return 0;
  return Math.max(1, Math.ceil(count * CHAMBER_FRACTION));
}

/**
 * Top 20% of each modality season table, among athletes with at least one wave on that table.
 * Rounded up, minimum 1. A past champion who is not in this slice is not seated.
 * Ties on points break by athlete id so the cutoff is stable.
 */
export function chamberAthleteIds(tables: readonly (readonly { athleteId: string; points: number }[])[]): string[] {
  const ids: string[] = [];
  for (const table of tables) {
    const points = new Map<string, number>();
    for (const row of table) {
      const current = points.get(row.athleteId);
      if (current == null || row.points > current) points.set(row.athleteId, row.points);
    }
    const ranked = [...points.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    for (const [id] of ranked.slice(0, chamberCutoff(ranked.length))) ids.push(id);
  }
  return ids;
}

export function dutyIsCurrent(pendingBallots: number): boolean {
  return pendingBallots <= 0;
}

/** Weekly progress. `remaining` is how many of the three placements are still owed. */
export function dutyStatusLine(remaining: number, locale: "en" | "pt" = "en"): string {
  const placed = remaining <= 0 ? 3 : Math.max(0, Math.min(3, 3 - remaining));
  if (locale === "pt") {
    if (placed >= 3) return "3 de 3 — sua onda entrou";
    return `${placed} de 3`;
  }
  if (placed >= 3) return "3 of 3 — your wave is in";
  return `${placed} of 3`;
}

export function ballotProgressLine(sealed: number, total: number): string {
  if (total <= 0) return "No ballots in the draw this week.";
  const noun = total === 1 ? "ballot" : "ballots";
  return `${sealed} of ${total} ${noun} this week`;
}

export function accuracyLine(summary: { mean: number; verdicts: number } | null): string {
  if (!summary) return "Your accuracy appears after Monday publishes a verdict you voted on.";
  const noun = summary.verdicts === 1 ? "published verdict" : "published verdicts";
  const mean = summary.mean.toFixed(1);
  return `Your accuracy: mean deviation ${mean} places across ${summary.verdicts} ${noun}.`;
}

export function meanAbsoluteDeviation(pairs: readonly { ballotPlace: number; finalPlace: number }[]): number | null {
  if (pairs.length === 0) return null;
  const total = pairs.reduce((sum, pair) => sum + Math.abs(pair.ballotPlace - pair.finalPlace), 0);
  return Math.round((total / pairs.length) * 10) / 10;
}

/**
 * Blind draw: take `count` entries, always from those the college has judged
 * least, and at random inside that tie.
 */
export function drawEntries<T extends { id: string; collegeBallots: number }>(
  candidates: readonly T[],
  count: number,
  random: () => number,
): T[] {
  const pool = [...candidates];
  const drawn: T[] = [];
  while (drawn.length < count && pool.length > 0) {
    let min = pool[0]!.collegeBallots;
    for (const item of pool) min = Math.min(min, item.collegeBallots);
    const tied = pool
      .filter((item) => item.collegeBallots === min)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const index = Math.min(tied.length - 1, Math.floor(random() * tied.length));
    const choice = tied[index]!;
    drawn.push(choice);
    const removeAt = pool.findIndex((item) => item.id === choice.id);
    pool.splice(removeAt, 1);
  }
  return drawn;
}

/**
 * Fill a weekly queue from one division at a time, so the waves on a ballot
 * can be ranked against each other. Within a division, the college still
 * draws the waves it has judged least.
 */
export function drawComparable<T extends { id: string; collegeBallots: number; edition: string }>(
  candidates: readonly T[],
  count: number,
  random: () => number,
): T[] {
  const pool = [...candidates];
  const drawn: T[] = [];
  while (drawn.length < count && pool.length > 0) {
    let min = pool[0]!.collegeBallots;
    for (const item of pool) min = Math.min(min, item.collegeBallots);
    const fresh = pool.filter((item) => item.collegeBallots === min);
    const groups = new Map<string, T[]>();
    for (const item of fresh) {
      const list = groups.get(item.edition) ?? [];
      list.push(item);
      groups.set(item.edition, list);
    }
    let best: T[] = [];
    for (const group of groups.values()) {
      if (group.length > best.length) best = group;
    }
    const take = Math.min(count - drawn.length, best.length);
    const picked = drawEntries(best, take, random);
    drawn.push(...picked);
    for (const item of picked) {
      const removeAt = pool.findIndex((row) => row.id === item.id);
      if (removeAt >= 0) pool.splice(removeAt, 1);
    }
  }
  return drawn;
}

/**
 * The three unlock waves share one list.
 * A list is one edition: theme, division, and sex. Neighbours exist only inside that edition.
 *
 * A non-empty list this week wins. Among those editions, the one with the most eligible waves
 * is used. A tie keeps the edition key that sorts first, so the choice does not flicker.
 *
 * With no list yet, the first wave is the one `drawComparable` would take, and the rest of the
 * unlock set stays in that edition.
 *
 * Fewer than three eligible waves in that edition: take every eligible wave from it, then fill
 * the rest of `count` with `drawComparable`. Eligibility is not widened. `count` stays the
 * weekly cap.
 */
export function drawNeighborBatch<T extends { id: string; collegeBallots: number; edition: string }>(
  candidates: readonly T[],
  count: number,
  random: () => number,
  listedEditions: readonly string[],
  unlock = 3,
): T[] {
  if (count <= 0) return [];
  const pool = [...candidates];
  const drawn: T[] = [];
  const unlockCount = Math.min(Math.max(0, Math.floor(unlock)), count);

  const takeFrom = (edition: string, n: number) => {
    if (n <= 0) return;
    const group = pool.filter((item) => item.edition === edition);
    const picked = drawEntries(group, Math.min(n, group.length), random);
    for (const item of picked) {
      drawn.push(item);
      const at = pool.findIndex((row) => row.id === item.id);
      if (at >= 0) pool.splice(at, 1);
    }
  };

  const present = [...new Set(listedEditions)].filter((edition) => pool.some((item) => item.edition === edition));
  if (present.length > 0 && unlockCount > 0) {
    const chosen = present
      .map((edition) => ({ edition, size: pool.filter((item) => item.edition === edition).length }))
      .sort((a, b) => b.size - a.size || (a.edition < b.edition ? -1 : a.edition > b.edition ? 1 : 0))[0]!.edition;
    takeFrom(chosen, unlockCount);
  } else if (unlockCount > 0 && pool.length > 0) {
    const anchor = drawComparable(pool, 1, random)[0];
    if (anchor) {
      drawn.push(anchor);
      const at = pool.findIndex((row) => row.id === anchor.id);
      if (at >= 0) pool.splice(at, 1);
      takeFrom(anchor.edition, unlockCount - 1);
    }
  }

  if (drawn.length < count && pool.length > 0) {
    drawn.push(...drawComparable(pool, count - drawn.length, random));
  }
  return drawn;
}

export type SealedCollegeBallot = { college: College; place: number };

export function collegeVerdictsFromBallots(ballots: readonly SealedCollegeBallot[]): {
  college: College;
  place: number | null;
  ballots: number;
}[] {
  return COLLEGES.map((college) => {
    const places = ballots.filter((ballot) => ballot.college === college).map((ballot) => ballot.place);
    return { college, place: collegeSeat(college, places), ballots: places.length };
  });
}

export function finalPlaceFromCollegeVerdicts(verdicts: readonly CollegeBallot[]): number | null {
  return medianCollegePlace(verdicts);
}

export type ProposedVerdict = {
  id: string;
  place: number;
  createdAt: number;
  seats: readonly CollegeBallot[];
};

/** Best first, then reverse so the better wave is inserted in front. The order is never a tie. */
export function verdictInsertionOrder(waves: readonly ProposedVerdict[]): ProposedVerdict[] {
  const bestFirst = [...waves].sort((a, b) =>
    compareRankedWaves(
      { id: a.id, createdAt: a.createdAt, seats: a.seats },
      { id: b.id, createdAt: b.createdAt, seats: b.seats },
    ),
  );
  return bestFirst.reverse();
}

/** Pure mirror of the Monday insert. Index 0 is the best place. */
export function nextBoard(board: readonly string[], waves: readonly ProposedVerdict[]): string[] {
  const next = [...board];
  for (const wave of verdictInsertionOrder(waves)) {
    const place = Math.min(Math.max(wave.place, 1), next.length + 1);
    next.splice(place - 1, 0, wave.id);
  }
  return next;
}
