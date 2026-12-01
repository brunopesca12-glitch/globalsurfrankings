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
};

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
