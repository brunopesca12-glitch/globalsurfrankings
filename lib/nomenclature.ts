import { isoWeekStart } from "@/lib/iso-week";

/**
 * The three-column nomenclature approved by Bruno (15/12 13:59, confirmed 14:08; PACOTE_DEV_PENDENTE.md lines 465-473).
 *   column 1 — the raw modality, used by the platform buttons (where you click to choose a ranking);
 *   column 2 — the wave of the week, used on the envelope cover / social content, prefixed by the Modality Sponsor
 *              when that seat is sold;
 *   column 3 — the title of the year (the person), used by the opened annual ranking, with the suffix
 *              "presented by [Leaderboard Sponsor]" when that seat is sold.
 * No sponsor exists in data at launch: every sponsor slot is an optional input, empty by default.
 */
export type NomenclatureRow = {
  slug: string;
  /** Column 1: raw modality. */
  modality: string;
  /** Column 2: the wave of the week. */
  week: string;
  /** Column 3: the title of the year. */
  year: string;
};

export const NOMENCLATURE: readonly NomenclatureRow[] = [
  { slug: "best-tube", modality: "Tube", week: "Tube of the Week", year: "Tube Rider of the Year" },
  { slug: "best-aerial", modality: "Aerial", week: "Aerial of the Week", year: "Aerialist of the Year" },
  { slug: "biggest-paddle-in", modality: "Paddle-In", week: "Big Wave of the Week", year: "Paddle-In Champion of the Year" },
  { slug: "best-small-wave", modality: "Small-Wave", week: "Small-Wave Ride of the Week", year: "Small-Wave Surfer of the Year" },
  // Kai 15/12 (GD-86 review): the combined line of the package (line 472) was only the joint table row;
  // the titles are split.
  { slug: "frontside", modality: "Frontside", week: "Frontside Line of the Week", year: "Frontside Surfer of the Year" },
  { slug: "backside", modality: "Backside", week: "Backside Line of the Week", year: "Backside Surfer of the Year" },
  { slug: "wave-pool", modality: "Pool", week: "Wave Pool Ride of the Week", year: "Pool Rider of the Year" },
];

/** Overall annual ranking, all modalities together. */
export const OVERALL_YEAR_TITLE = "Global Surfer of the Year";

export function nomenclatureFor(slug: string): NomenclatureRow | undefined {
  return NOMENCLATURE.find((row) => row.slug === slug);
}

function clean(value: string | null | undefined): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** Column 1, for platform buttons. Falls back to the given catalogue name for an unknown slug. */
export function modalityButtonLabel(slug: string, fallback = slug): string {
  return nomenclatureFor(slug)?.modality ?? fallback;
}

/** Column 2 with the Modality Sponsor in front when there is one: "[Modality Sponsor] Wave Pool Ride of the Week". */
export function weekTitle(slug: string, modalitySponsor?: string | null): string {
  const row = nomenclatureFor(slug);
  if (!row) return "";
  const sponsor = clean(modalitySponsor);
  return sponsor ? `${sponsor} ${row.week}` : row.week;
}

/** Column 3 with the suffix "presented by [Leaderboard Sponsor]" when there is one. */
export function annualTitle(slug: string, leaderboardSponsor?: string | null): string {
  const row = nomenclatureFor(slug);
  return row ? withLeaderboardSuffix(row.year, leaderboardSponsor) : "";
}

/** Overall: "Global Surfer of the Year, presented by [Leaderboard Sponsor]". */
export function overallAnnualTitle(leaderboardSponsor?: string | null): string {
  return withLeaderboardSuffix(OVERALL_YEAR_TITLE, leaderboardSponsor);
}

export function withLeaderboardSuffix(title: string, leaderboardSponsor?: string | null): string {
  const sponsor = clean(leaderboardSponsor);
  return sponsor ? `${title}, presented by ${sponsor}` : title;
}

const WEEK_SUFFIX = " of the Week";
/**
 * The shortest column-2 name that Bruno set on two lines is "Wave Pool Ride of the Week" (15/12 14:33, 14:37);
 * Shorter names stay on one line.
 */
export const TWO_LINE_MIN_LENGTH = "Wave Pool Ride of the Week".length;

export type CoverLines = { line1: string; line2: string | null };

/**
 * Cover lines for a column-2 title. A long name is set on two lines: line 1 "[Modality Sponsor] Wave Pool Ride",
 * line 2 "of the Week" (slightly smaller). "Long" = at least as long as "Wave Pool Ride of the Week" (26 characters),
 * the name Bruno called long; a sponsor in front only makes it longer.
 */
export function coverLines(title: string): CoverLines {
  const text = clean(title);
  if (text.endsWith(WEEK_SUFFIX) && text.length >= TWO_LINE_MIN_LENGTH) {
    return { line1: text.slice(0, -WEEK_SUFFIX.length), line2: WEEK_SUFFIX.trim() };
  }
  return { line1: text, line2: null };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "WEEK n" of a season. Season One week 1 is 2027-W01 (1–8 January, ranking 11 January).
 * Week 43 is 2027-W43 (judging closes 31 October, ranking 1 November). Never below 1.
 */
export function seasonWeekNumber(isoYear: number, isoWeek: number, seasonStartsOn: string): number {
  if (seasonStartsOn === "2027-01-01") {
    const start = isoWeekStart(2027, 1);
    const week = isoWeekStart(isoYear, isoWeek);
    return Math.max(1, Math.round((week.getTime() - start.getTime()) / (7 * DAY_MS)) + 1);
  }
  const start = new Date(`${seasonStartsOn}T00:00:00.000Z`);
  const startWeek = isoWeekStart(isoYearOf(start), isoWeekOf(start));
  const week = isoWeekStart(isoYear, isoWeek);
  return Math.max(1, Math.round((week.getTime() - startWeek.getTime()) / (7 * DAY_MS)) + 1);
}

function isoYearOf(date: Date): number {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  utc.setUTCDate(utc.getUTCDate() + 4 - (utc.getUTCDay() || 7));
  return utc.getUTCFullYear();
}

function isoWeekOf(date: Date): number {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  utc.setUTCDate(utc.getUTCDate() + 4 - (utc.getUTCDay() || 7));
  const yearStart = Date.UTC(utc.getUTCFullYear(), 0, 1);
  return Math.ceil(((utc.getTime() - yearStart) / DAY_MS + 1) / 7);
}

/** "WEEK n · SEASON yyyy", as on the approved cover. */
export function weekSeasonLine(week: number, season: number): string {
  return `WEEK ${week} · SEASON ${season}`;
}
