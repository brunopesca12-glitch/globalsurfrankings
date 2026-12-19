/**
 * ISO-8601 week numbers (Monday-based, week 1 contains the year's first Thursday).
 * Competition weeks use those numbers with two UTC−03 clocks:
 * submissions roll at Friday 23:59:59.999 UTC−03, judging at Sunday 23:59:59.999 UTC−03.
 * Brazil has no daylight saving, so UTC−03 is a fixed three-hour offset.
 */
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Fixed offset. UTC−03 wall time is this many milliseconds behind UTC. */
export const UTC_MINUS_3_MS = 3 * HOUR_MS;

/**
 * Saturday 00:00:00.000 UTC−03 is Saturday 03:00:00.000 UTC.
 * Adding 45 hours lands that instant on Monday 00:00:00.000 UTC, the next ISO week.
 * Friday 23:59:59.999 UTC−03 plus 45 hours is still Sunday of the current ISO week.
 */
export const SUBMISSION_WEEK_SHIFT_MS = 45 * HOUR_MS;

export function isoWeek(date: Date): { isoYear: number; isoWeek: number } {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return { isoYear, isoWeek: week };
}

/** The one identity for a competition week. Quota, rankings, and payment periods share it. */
export function weekKey(isoYear: number, isoWeek: number): string {
  return `${isoYear}-W${String(isoWeek).padStart(2, "0")}`;
}

export function weekIndex(isoYear: number, isoWeek: number): number {
  return isoYear * 100 + isoWeek;
}

/** Monday 00:00:00.000 UTC of an ISO week. */
export function isoWeekStart(isoYear: number, week: number): Date {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Weekday = jan4.getUTCDay() || 7;
  const week1Monday = jan4.getTime() - (jan4Weekday - 1) * DAY_MS;
  return new Date(week1Monday + (week - 1) * 7 * DAY_MS);
}

export function previousIsoWeek(week: { isoYear: number; isoWeek: number }): { isoYear: number; isoWeek: number } {
  return isoWeek(new Date(isoWeekStart(week.isoYear, week.isoWeek).getTime() - 1));
}

/** ISO week of the UTC instant. Payment cursors that walk Mondays keep this. */
export function isoWeekKey(date: Date): string {
  const week = isoWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/**
 * Week a submission belongs to.
 * Friday 23:59:59.999 UTC−03 stays in the current week.
 * Saturday 00:00:00.000 UTC−03 enters the following week.
 */
export function submissionWeek(date: Date): { isoYear: number; isoWeek: number } {
  return isoWeek(new Date(date.getTime() + SUBMISSION_WEEK_SHIFT_MS));
}

export function submissionWeekKey(date: Date): string {
  const week = submissionWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/**
 * Week whose judging is still open.
 * Sunday 23:59:59.999 UTC−03 stays in the closing week.
 * Monday 00:00:00.000 UTC−03 opens the next week.
 */
export function judgingWeek(date: Date): { isoYear: number; isoWeek: number } {
  return isoWeek(new Date(date.getTime() - UTC_MINUS_3_MS));
}

export function judgingWeekKey(date: Date): string {
  const week = judgingWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/** Last instant a submission still belongs to that competition week: Friday 23:59:59.999 UTC−03. */
export function submissionClose(isoYear: number, week: number): Date {
  return new Date(isoWeekStart(isoYear, week).getTime() + 5 * DAY_MS + UTC_MINUS_3_MS - 1);
}

/** Last instant judging is open for that competition week: Sunday 23:59:59.999 UTC−03. */
export function judgingClose(isoYear: number, week: number): Date {
  return new Date(isoWeekStart(isoYear, week).getTime() + 7 * DAY_MS + UTC_MINUS_3_MS - 1);
}

export function judgingHasClosed(isoYear: number, week: number, now: Date): boolean {
  return now.getTime() > judgingClose(isoYear, week).getTime();
}

/**
 * A new seal is accepted only while that wave's judging week is still open.
 * Sunday 23:59:59.999 UTC−03 is the last instant. Monday belongs to the next week.
 */
export function sealWeekOpen(entry: { isoYear: number; isoWeek: number }, now: Date): boolean {
  return !judgingHasClosed(entry.isoYear, entry.isoWeek, now);
}

/**
 * A closed week still accepts ballots when the wave is submitted and waiting on quorum,
 * or it was held for the judging duty and that hold has been released.
 * An ordinary closed week, and a wave that has already scored, stays closed.
 */
export function isCarryoverEntry(
  entry: { isoYear: number; isoWeek: number; holdReason?: string | null },
  now: Date,
): boolean {
  if (entryInOpenJudgingWeek(entry, now)) return false;
  if (!judgingHasClosed(entry.isoYear, entry.isoWeek, now)) return false;
  return entry.holdReason === "QUORUM" || entry.holdReason === "DUTY" || entry.holdReason === "REVIEW";
}

export function ballotWeekOpen(
  entry: { isoYear: number; isoWeek: number; status?: string; holdReason?: string | null },
  now: Date,
): boolean {
  if (sealWeekOpen(entry, now)) return true;
  if (entry.status != null && entry.status !== "SUBMITTED") return false;
  return isCarryoverEntry(entry, now);
}

/** Monday 00:00:00.000 UTC−03, when this wave's judging week opens. */
export function judgingWeekOpens(isoYear: number, isoWeek: number): Date {
  return new Date(isoWeekStart(isoYear, isoWeek).getTime() + UTC_MINUS_3_MS);
}

/** True once Monday 00:00 UTC−03 of the wave's own judging week has arrived. */
export function judgingWeekHasOpened(isoYear: number, isoWeek: number, now: Date): boolean {
  return now.getTime() >= judgingWeekOpens(isoYear, isoWeek).getTime();
}

/** The wave's week is the judging week open at `now`. Future weeks and closed weeks are not. */
export function entryInOpenJudgingWeek(entry: { isoYear: number; isoWeek: number }, now: Date): boolean {
  const open = judgingWeek(now);
  return entry.isoYear === open.isoYear && entry.isoWeek === open.isoWeek;
}

/**
 * Inclusive start and exclusive end of the judging window.
 * Monday 00:00:00.000 UTC−03 through the next Monday 00:00:00.000 UTC−03.
 */
export function judgingBounds(date: Date): { start: Date; end: Date } {
  const week = judgingWeek(date);
  const start = new Date(isoWeekStart(week.isoYear, week.isoWeek).getTime() + UTC_MINUS_3_MS);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
}

/**
 * The Monday results run publishes the week whose judging has already closed.
 * At Monday 12:00 UTC−03 the open judging week is the new one, so this steps back one.
 */
export function resultsWeek(now: Date): { isoYear: number; isoWeek: number } {
  return previousIsoWeek(judgingWeek(now));
}

/** Monday 00:00 UTC through the next Monday 00:00 UTC. Kept for callers that want the ISO span. */
export function isoWeekBounds(date: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = start.getUTCDay() || 7;
  start.setUTCDate(start.getUTCDate() - (weekday - 1));
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
}
