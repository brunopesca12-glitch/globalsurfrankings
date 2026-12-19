/**
 * Constitution Art. 20. A season ranking is the sum of an athlete's best ten
 * weekly scores inside one modality and division. A weekly score is that
 * modality's points in one ISO week. The week identity is `weekKey` (UTC).
 * The per-week points curve is unchanged.
 */

import { weekKey } from "@/lib/iso-week";

export const SEASON_COUNTING_WEEKS = 10;

export const SEASON_POINTS_NOTE = "Season points add the ten best weeks of each modality.";

export const SEASON_POINTS_NOTE_PT = "Os pontos da temporada somam as dez melhores semanas de cada modalidade.";

export type WeeklyScore = {
  points: number;
  results: number;
};

export type SeasonScoreInput = {
  athleteId: string;
  isoYear: number;
  isoWeek: number;
  points: number;
  /** When set, this week stays inside that modality and does not add to another title. */
  modalityKey?: string;
  /** 1 is a weekly win. Absent on rows scored before weekly places were stored. */
  weeklyPlace?: number | null;
};

export type SeasonTiebreak = {
  weeklyWins: number;
  /** Lowest weekly place of the year. Null when no weekly place is stored. */
  bestResultant: number | null;
  activeWeeks: number;
};

/**
 * After points: more weekly wins, then the best single-week placement.
 * A remaining tie is shared (same rank number). Athlete id is only a stable display order.
 */
export function seasonTiebreakKey(row: {
  points: number;
  weeklyWins?: number;
  bestResultant?: number | null;
}): string {
  const best = row.bestResultant != null && row.bestResultant > 0 ? row.bestResultant : Number.POSITIVE_INFINITY;
  return `${row.points}|${row.weeklyWins ?? 0}|${best}`;
}

export function sameSeasonRank(
  a: { points: number; weeklyWins?: number; bestResultant?: number | null },
  b: { points: number; weeklyWins?: number; bestResultant?: number | null },
): boolean {
  return seasonTiebreakKey(a) === seasonTiebreakKey(b);
}

export function compareSeasonRows(a: {
  points: number;
  athleteId: string;
  weeklyWins?: number;
  bestResultant?: number | null;
  activeWeeks?: number;
}, b: {
  points: number;
  athleteId: string;
  weeklyWins?: number;
  bestResultant?: number | null;
  activeWeeks?: number;
}): number {
  if (a.points !== b.points) return b.points - a.points;
  const wins = (b.weeklyWins ?? 0) - (a.weeklyWins ?? 0);
  if (wins !== 0) return wins;
  const aBest = a.bestResultant != null && a.bestResultant > 0 ? a.bestResultant : Number.POSITIVE_INFINITY;
  const bBest = b.bestResultant != null && b.bestResultant > 0 ? b.bestResultant : Number.POSITIVE_INFINITY;
  if (aBest !== bBest) return aBest - bBest;
  return a.athleteId < b.athleteId ? -1 : a.athleteId > b.athleteId ? 1 : 0;
}

/** Competition ranking: tied rows share a place, and the next place skips (1, 2, 2, 4). */
export function sharedSeasonPlaces<T extends { points: number; weeklyWins?: number; bestResultant?: number | null }>(
  rows: readonly T[],
): number[] {
  const places: number[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    if (index === 0) {
      places.push(1);
      continue;
    }
    places.push(sameSeasonRank(rows[index - 1]!, rows[index]!) ? places[index - 1]! : index + 1);
  }
  return places;
}

/** Tie-break facts for every athlete in the rows. Weeks that do not count for points still count here. */
export function seasonTiebreaks(rows: readonly SeasonScoreInput[]): Map<string, SeasonTiebreak> {
  const wins = new Map<string, Set<string>>();
  const best = new Map<string, number>();
  const weeks = new Map<string, Set<string>>();
  for (const row of rows) {
    const week = rankingWeekKey(row);
    const seen = weeks.get(row.athleteId) ?? new Set<string>();
    seen.add(week);
    weeks.set(row.athleteId, seen);
    if (row.weeklyPlace === 1) {
      const won = wins.get(row.athleteId) ?? new Set<string>();
      won.add(week);
      wins.set(row.athleteId, won);
    }
    if (row.weeklyPlace != null && row.weeklyPlace > 0) {
      const current = best.get(row.athleteId);
      if (current == null || row.weeklyPlace < current) best.set(row.athleteId, row.weeklyPlace);
    }
  }
  const totals = new Map<string, SeasonTiebreak>();
  for (const [athleteId, seen] of weeks) {
    totals.set(athleteId, {
      weeklyWins: wins.get(athleteId)?.size ?? 0,
      bestResultant: best.get(athleteId) ?? null,
      activeWeeks: seen.size,
    });
  }
  return totals;
}

export { weekKey };

function rankingWeekKey(row: Pick<SeasonScoreInput, "isoYear" | "isoWeek" | "modalityKey">): string {
  const week = weekKey(row.isoYear, row.isoWeek);
  return row.modalityKey ? `${row.modalityKey}:${week}` : week;
}

export function addWeeklyScore(weeks: Map<string, WeeklyScore>, key: string, points: number): void {
  const current = weeks.get(key) ?? { points: 0, results: 0 };
  current.points = Math.round((current.points + points) * 100) / 100;
  current.results += 1;
  weeks.set(key, current);
}

/** Highest `limit` weekly scores. Fewer weeks uses every week. */
export function bestWeeklyTotal(
  weeks: Iterable<WeeklyScore>,
  limit = SEASON_COUNTING_WEEKS,
): { points: number; results: number; weeks: number } {
  const ranked = [...weeks].sort((a, b) => b.points - a.points);
  const counted = ranked.slice(0, limit < 0 ? 0 : limit);
  let points = 0;
  let results = 0;
  for (const week of counted) {
    points = Math.round((points + week.points) * 100) / 100;
    results += week.results;
  }
  return { points, results, weeks: counted.length };
}

/**
 * Season points for each athlete. `results` counts placed results inside the
 * weeks that count, not the weeks that were dropped.
 */
export function seasonRankingTotals(
  rows: readonly SeasonScoreInput[],
  limit = SEASON_COUNTING_WEEKS,
): Map<string, { points: number; results: number }> {
  const byAthlete = new Map<string, Map<string, WeeklyScore>>();
  for (const row of rows) {
    const weeks = byAthlete.get(row.athleteId) ?? new Map<string, WeeklyScore>();
    addWeeklyScore(weeks, rankingWeekKey(row), row.points);
    byAthlete.set(row.athleteId, weeks);
  }
  const totals = new Map<string, { points: number; results: number }>();
  for (const [athleteId, weeks] of byAthlete) {
    const total = bestWeeklyTotal(weeks.values(), limit);
    totals.set(athleteId, { points: total.points, results: total.results });
  }
  return totals;
}
