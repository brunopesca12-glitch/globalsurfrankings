/**
 * Constitution Art. 20. A season ranking is the sum of an athlete's best ten
 * weekly scores inside that division. A weekly score is the points from every
 * placed result in one ISO week (across titles). The per-week points curve is
 * unchanged.
 */

export const SEASON_COUNTING_WEEKS = 10;

export type WeeklyScore = {
  points: number;
  results: number;
};

export type SeasonScoreInput = {
  athleteId: string;
  isoYear: number;
  isoWeek: number;
  points: number;
};

export function weekKey(isoYear: number, isoWeek: number): string {
  return `${isoYear}-W${String(isoWeek).padStart(2, "0")}`;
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
    addWeeklyScore(weeks, weekKey(row.isoYear, row.isoWeek), row.points);
    byAthlete.set(row.athleteId, weeks);
  }
  const totals = new Map<string, { points: number; results: number }>();
  for (const [athleteId, weeks] of byAthlete) {
    const total = bestWeeklyTotal(weeks.values(), limit);
    totals.set(athleteId, { points: total.points, results: total.results });
  }
  return totals;
}
