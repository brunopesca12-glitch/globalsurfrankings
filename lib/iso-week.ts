/**
 * ISO-8601 week numbers (Monday-based, week 1 contains the year's first Thursday).
 * Competition weeks use those numbers on UTC clocks:
 * submissions roll at Friday 23:59:59.999 UTC, judging at Sunday 23:59:59.999 UTC.
 * Season One week 1 is 1–8 January 2027: Friday 1 January through Friday 8 January
 * share one submission window, judging closes Sunday 10 January, ranking Monday 11 January.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Saturday 00:00:00.000 UTC plus 48 hours is Monday 00:00:00.000 UTC, the next ISO week. */
export const SUBMISSION_WEEK_SHIFT_MS = 48 * 60 * 60 * 1000;

const SEASON_ONE_WEEK1_START_MS = Date.UTC(2027, 0, 1);
const SEASON_ONE_WEEK1_SUBMISSION_END_MS = Date.UTC(2027, 0, 8, 23, 59, 59, 999);
const SEASON_ONE_WEEK1_JUDGING_END_MS = Date.UTC(2027, 0, 10, 23, 59, 59, 999);
const SEASON_ONE_WEEK1 = { isoYear: 2027, isoWeek: 1 };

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

function inSeasonOneWeek1Submission(date: Date): boolean {
  const t = date.getTime();
  return t >= SEASON_ONE_WEEK1_START_MS && t <= SEASON_ONE_WEEK1_SUBMISSION_END_MS;
}

function inSeasonOneWeek1Judging(date: Date): boolean {
  const t = date.getTime();
  return t >= SEASON_ONE_WEEK1_START_MS && t <= SEASON_ONE_WEEK1_JUDGING_END_MS;
}

/**
 * Week a submission belongs to.
 * Friday 23:59:59.999 UTC stays in the current week.
 * Saturday 00:00:00.000 UTC enters the following week.
 * Season One week 1 holds 1–8 January 2027.
 */
export function submissionWeek(date: Date): { isoYear: number; isoWeek: number } {
  if (inSeasonOneWeek1Submission(date)) return { ...SEASON_ONE_WEEK1 };
  return isoWeek(new Date(date.getTime() + SUBMISSION_WEEK_SHIFT_MS));
}

export function submissionWeekKey(date: Date): string {
  const week = submissionWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/**
 * Week whose judging is still open.
 * Sunday 23:59:59.999 UTC stays in the closing week.
 * Monday 00:00:00.000 UTC opens the next week.
 * Season One week 1 judging stays open through Sunday 10 January 2027.
 */
export function judgingWeek(date: Date): { isoYear: number; isoWeek: number } {
  if (inSeasonOneWeek1Judging(date)) return { ...SEASON_ONE_WEEK1 };
  return isoWeek(date);
}

export function judgingWeekKey(date: Date): string {
  const week = judgingWeek(date);
  return weekKey(week.isoYear, week.isoWeek);
}

/** Last instant a submission still belongs to that competition week: Friday 23:59:59.999 UTC. */
export function submissionClose(isoYear: number, week: number): Date {
  if (isoYear === 2027 && week === 1) return new Date(SEASON_ONE_WEEK1_SUBMISSION_END_MS);
  return new Date(isoWeekStart(isoYear, week).getTime() + 5 * DAY_MS - 1);
}

/** Last instant judging is open for that competition week: Sunday 23:59:59.999 UTC. */
export function judgingClose(isoYear: number, week: number): Date {
  if (isoYear === 2027 && week === 1) return new Date(SEASON_ONE_WEEK1_JUDGING_END_MS);
  return new Date(isoWeekStart(isoYear, week).getTime() + 7 * DAY_MS - 1);
}

export function judgingHasClosed(isoYear: number, week: number, now: Date): boolean {
  return now.getTime() > judgingClose(isoYear, week).getTime();
}

/**
 * A new seal is accepted only while that wave's judging week is still open.
 * Sunday 23:59:59.999 UTC is the last instant. Monday belongs to the next week.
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

/** Monday 00:00:00.000 UTC, when this wave's judging week opens. */
export function judgingWeekOpens(isoYear: number, isoWeek: number): Date {
  if (isoYear === 2027 && isoWeek === 1) return new Date(SEASON_ONE_WEEK1_START_MS);
  return isoWeekStart(isoYear, isoWeek);
}

/** True once Monday 00:00 UTC of the wave's own judging week has arrived. */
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
 * Monday 00:00:00.000 UTC through the next Monday 00:00:00.000 UTC.
 */
export function judgingBounds(date: Date): { start: Date; end: Date } {
  const week = judgingWeek(date);
  const start = judgingWeekOpens(week.isoYear, week.isoWeek);
  const end = new Date(judgingClose(week.isoYear, week.isoWeek).getTime() + 1);
  return { start, end };
}

/**
 * The Monday results run publishes the week whose judging has already closed.
 * At Monday 12:00 UTC the open judging week is the new one, so this steps back one.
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
