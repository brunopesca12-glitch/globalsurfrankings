/**
 * One calendar rule.
 *
 * Preseason is December 2026 and does not count. Season One is 1 January 2027
 * through 31 October 2027. Every season after that runs 1 November through 31
 * October. Age for a division is the athlete's age on the last day of that
 * season. Vintage is the calendar year the season ends, so Season One stays
 * vintage 2027 and the next season is vintage 2028.
 */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const CARDINALS = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
  "Twenty",
] as const;

/** Footage filmed in November may be entered before preseason opens. */
const EARLY_FOOTAGE_START = "2026-11-01";

export type SeasonSpan = {
  index: number;
  vintage: number;
  name: string;
  startsOn: string;
  endsOn: string;
  ageAsOf: string;
  countsForRanking: boolean;
  galaLabel: string;
};

export type SeasonWindow = "before" | "preseason" | "season";

/** "Season One" through "Season Twenty", then "Season 21". */
export function seasonOrdinalName(index: number): string {
  const word = CARDINALS[index];
  return word ? `Season ${word}` : `Season ${index}`;
}

export function longDate(iso: string): string {
  const month = MONTHS[Number(iso.slice(5, 7)) - 1];
  const day = Number(iso.slice(8, 10));
  if (!month || !day) return iso;
  return `${day} ${month} ${iso.slice(0, 4)}`;
}

function span(input: Omit<SeasonSpan, "ageAsOf" | "galaLabel">): SeasonSpan {
  return {
    ...input,
    ageAsOf: input.endsOn,
    galaLabel: `after ${longDate(input.endsOn)}`,
  };
}

/** Only the exact value "1" turns December on. Absent, blank, and every other value leave it off. */
export function preseasonEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.GSR_PRESEASON_ENABLED?.trim() === "1";
}

/** Calendar day inside 1–31 December 2026. Callers pass the America/Sao_Paulo date, not the UTC date. */
export function inDecemberWindow(day: string): boolean {
  return day >= PRESEASON.startsOn && day <= PRESEASON.endsOn;
}

/** Case-insensitive allowlist. An empty or missing list allows nobody. */
export function preseasonInviteAllows(email: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return false;
  const list = (env.GSR_PRESEASON_INVITES ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
  return list.includes(wanted);
}

/**
 * `outside` is any day that is not 1–31 December 2026.
 * `open` is that window with the switch on and the email on the allowlist.
 * `closed` is that window for everyone else, including a switch that is off.
 */
export function preseasonGate(day: string, email: string, env: NodeJS.ProcessEnv = process.env): "outside" | "open" | "closed" {
  if (!inDecemberWindow(day)) return "outside";
  if (!preseasonEnabled(env) || !preseasonInviteAllows(email, env)) return "closed";
  return "open";
}

/** The closed-test line is shown only inside the window, and only to an invited account. */
export function showClosedTestNotice(day: string, email: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return seasonWindowFor(day, env) === "preseason" && preseasonInviteAllows(email, env);
}

/** English marker for pages that still name the window. Null when the switch is off or the day is outside it. */
export function preseasonPageTitle(day: string, env: NodeJS.ProcessEnv = process.env): "Preseason" | null {
  if (!preseasonEnabled(env) || !inDecemberWindow(day)) return null;
  return "Preseason";
}

/** December 2026. Points never enter an official season. */
export const PRESEASON: SeasonSpan = {
  index: 0,
  vintage: 2026,
  name: "Preseason 2026",
  startsOn: "2026-12-01",
  endsOn: "2026-12-31",
  ageAsOf: "2026-12-31",
  countsForRanking: false,
  galaLabel: "after 31 December 2026",
};

export const SEASON_ONE: SeasonSpan = span({
  index: 1,
  vintage: 2027,
  name: seasonOrdinalName(1),
  startsOn: "2027-01-01",
  endsOn: "2027-10-31",
  countsForRanking: true,
});

/** Instant Season One opens (E-03). Nothing submitted earlier scores on its table. */
export const SEASON_ONE_OPENS_AT = new Date("2027-01-01T00:00:00.000Z");

/** UTC calendar day (YYYY-MM-DD). Pass this to seasonOn, entryVintage and captureWindow. */
export function utcCalendarDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Official-table gate. Preseason never counts. A Season One row created
 * before 2027-01-01 00:00 UTC does not count, even if it sits in 2026-W53.
 * Days 1–3 January 2027 stay a partial contest inside 2026-W53 and do count.
 */
export function scoresOnOfficialTable(input: {
  vintage: number;
  countsForRanking?: boolean;
  createdAt: Date;
}): boolean {
  if (!countsTowardFounding(input)) return false;
  if (input.vintage === SEASON_ONE.vintage && input.createdAt.getTime() < SEASON_ONE_OPENS_AT.getTime()) {
    return false;
  }
  return true;
}

/** Official season by index. 1 is Season One. 2 starts 1 November 2027. */
export function officialSeason(index: number): SeasonSpan {
  if (!Number.isInteger(index) || index < 1) {
    throw new Error("season index starts at 1");
  }
  if (index === 1) return SEASON_ONE;
  const endYear = 2026 + index;
  return span({
    index,
    vintage: endYear,
    name: seasonOrdinalName(index),
    startsOn: `${endYear - 1}-11-01`,
    endsOn: `${endYear}-10-31`,
    countsForRanking: true,
  });
}

export function officialSeasonByVintage(vintage: number): SeasonSpan | null {
  if (!Number.isInteger(vintage) || vintage < SEASON_ONE.vintage) return null;
  const season = officialSeason(vintage - 2026);
  return season.vintage === vintage ? season : null;
}

/** The preseason or official season that contains `day`. `day` is an America/Sao_Paulo calendar date (YYYY-MM-DD). */
export function seasonOn(day: string): SeasonSpan | null {
  if (preseasonEnabled() && inDecemberWindow(day)) return PRESEASON;
  if (day < SEASON_ONE.startsOn) return null;
  if (day <= SEASON_ONE.endsOn) return SEASON_ONE;
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  if (!year || !month) return null;
  const endYear = month >= 11 ? year + 1 : year;
  return officialSeason(endYear - 2026);
}

function seasonWindowFor(day: string, env: NodeJS.ProcessEnv): SeasonWindow {
  if (day < PRESEASON.startsOn) return "before";
  if (inDecemberWindow(day)) return preseasonEnabled(env) ? "preseason" : "before";
  return "season";
}

export function seasonWindow(day: string, env: NodeJS.ProcessEnv = process.env): SeasonWindow {
  return seasonWindowFor(day, env);
}

/** The season a new entry is filed in. Before preseason the scaffold is Season One. */
export function entryVintage(day: string): number {
  if (seasonWindow(day) === "preseason") return PRESEASON.vintage;
  return seasonOn(day)?.vintage ?? SEASON_ONE.vintage;
}

/**
 * Dates a camera file may carry. Before preseason opens, November footage is
 * allowed. A file from outside the season being entered is not.
 */
export function captureWindow(day: string): { startsOn: string; endsOn: string } {
  const window = seasonWindow(day);
  if (window === "preseason") return { startsOn: PRESEASON.startsOn, endsOn: PRESEASON.endsOn };
  if (window === "before") return { startsOn: EARLY_FOOTAGE_START, endsOn: PRESEASON.endsOn };
  const season = seasonOn(day) ?? SEASON_ONE;
  return { startsOn: season.startsOn, endsOn: season.endsOn };
}

/** True when the season's points belong on an official table. Preseason never does. */
export function countsTowardFounding(season: { vintage: number; countsForRanking?: boolean }): boolean {
  if (season.countsForRanking === false) return false;
  return officialSeasonByVintage(season.vintage) != null;
}

/** Mondays from `startsOn` through `endsOn`, inclusive. */
export function mondayCount(startsOn: string, endsOn: string): number {
  const start = utcDay(startsOn);
  const end = utcDay(endsOn);
  const weekday = new Date(start).getUTCDay();
  const untilMonday = weekday === 1 ? 0 : weekday === 0 ? 1 : 8 - weekday;
  let count = 0;
  for (let cursor = start + untilMonday * 86_400_000; cursor <= end; cursor += 7 * 86_400_000) {
    count += 1;
  }
  return count;
}

function utcDay(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}
