import { isoWeekStart } from "@/lib/iso-week";

/**
 * The three-column nomenclature for the seventeen Season One modalities (package 22/12/2026).
 *   column 1 — the raw modality, used by the platform buttons;
 *   column 2 — the wave of the week, used on the envelope cover;
 *   column 3 — the title of the year.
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
  { slug: "tube", modality: "Tube", week: "Tube of the Week", year: "Tube Rider of the Year" },
  { slug: "tube-of-consequence", modality: "Tube of Consequence", week: "Consequence Tube of the Week", year: "Consequence Tube Rider of the Year" },
  { slug: "step-off-tube", modality: "Step-Off Tube", week: "Step-Off Tube of the Week", year: "Step-Off Tube Rider of the Year" },
  { slug: "frontside-lines", modality: "Frontside Lines", week: "Frontside Line of the Week", year: "Frontside Surfer of the Year" },
  { slug: "big-frontside-lines", modality: "Big Frontside Lines", week: "Big Frontside Line of the Week", year: "Big Frontside Surfer of the Year" },
  { slug: "backside-lines", modality: "Backside Lines", week: "Backside Line of the Week", year: "Backside Surfer of the Year" },
  { slug: "big-backside-lines", modality: "Big Backside Lines", week: "Big Backside Line of the Week", year: "Big Backside Surfer of the Year" },
  { slug: "beach-break", modality: "Beach Break", week: "Beach Break Wave of the Week", year: "Beach Break Surfer of the Year" },
  { slug: "overhead-beach-break", modality: "Overhead Beach Break", week: "Overhead Wave of the Week", year: "Overhead Beach Break Surfer of the Year" },
  { slug: "small-beach-break", modality: "Small Beach Break", week: "Small-Wave Ride of the Week", year: "Small-Wave Surfer of the Year" },
  { slug: "aerial", modality: "Aerial", week: "Aerial of the Week", year: "Aerialist of the Year" },
  { slug: "big-wave-paddle-in", modality: "Big Wave Paddle-In", week: "Big Paddle-In Wave of the Week", year: "Paddle-In Champion of the Year" },
  { slug: "big-wave-tow-in", modality: "Big Wave Tow-In", week: "Big Tow-In Wave of the Week", year: "Tow-In Champion of the Year" },
  { slug: "pool-tube", modality: "Pool Tube", week: "Pool Tube of the Week", year: "Pool Tube Rider of the Year" },
  { slug: "pool-frontside-lines", modality: "Pool Frontside Lines", week: "Pool Frontside Line of the Week", year: "Pool Frontside Surfer of the Year" },
  { slug: "pool-backside-lines", modality: "Pool Backside Lines", week: "Pool Backside Line of the Week", year: "Pool Backside Surfer of the Year" },
  { slug: "pool-aerial", modality: "Pool Aerial", week: "Pool Aerial of the Week", year: "Pool Aerialist of the Year" },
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

/** Column 2 with the Modality Sponsor in front when there is one. */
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
 * Long week names wrap onto two lines. "Overhead Wave of the Week" is 26 characters.
 */
export const TWO_LINE_MIN_LENGTH = "Overhead Wave of the Week".length;

export type CoverLines = { line1: string; line2: string | null };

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
