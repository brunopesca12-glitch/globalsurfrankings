/**
 * ISO-8601 week (Monday-based, week 1 contains the year's first Thursday).
 * The week boundary stays midnight UTC. The board drop is a separate clock: Monday noon in America/Sao_Paulo.
 */
export function isoWeek(date: Date): { isoYear: number; isoWeek: number } {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { isoYear, isoWeek: week };
}

/** The one identity for an ISO week. Quota, rankings, and payment periods share it. */
export function weekKey(isoYear: number, isoWeek: number): string {
  return `${isoYear}-W${String(isoWeek).padStart(2, "0")}`;
}

export function isoWeekKey(date: Date): string {
  const week = isoWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/** Monday 00:00 UTC through the next Monday 00:00 UTC. That end is Sunday 21:00 in São Paulo. */
export function isoWeekBounds(date: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = start.getUTCDay() || 7;
  start.setUTCDate(start.getUTCDate() - (weekday - 1));
  return { start, end: new Date(start.getTime() + 7 * 86_400_000) };
}
