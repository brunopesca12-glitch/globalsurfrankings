import { seasonMondayCount, weekInProgress } from "@/lib/desktop-leaderboard";
import { SEASON_ONE } from "@/lib/seasons";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export type PortalWeekCounts = { waves: number; placements: number; judges: number };

export const EMPTY_PORTAL_WEEK: PortalWeekCounts = { waves: 0, placements: 0, judges: 0 };

export type WeekMark = "done" | "current" | "ahead";

export type PortalWeekView = {
  /** True until the first Monday 12:00 UTC of the season. */
  beforeFirst: boolean;
  /** Competition week inside the season. Null before the first ranking and after the season closes. */
  weekNumber: number | null;
  weekTotal: number;
  /** UTC calendar day of the first ranking, YYYY-MM-DD. */
  firstRankingIso: string;
  marks: WeekMark[];
  /** Cover line uses the previous ranked week once one exists, otherwise week 1. */
  coverWeek: number;
  counts: PortalWeekCounts;
};

/** First ranking Monday at 12:00 UTC. Season One week 1 publishes 11 January 2027. */
export function firstRankingInstant(startsOn = SEASON_ONE.startsOn): Date {
  if (startsOn === "2027-01-01") return new Date("2027-01-11T12:00:00.000Z");
  const start = Date.UTC(Number(startsOn.slice(0, 4)), Number(startsOn.slice(5, 7)) - 1, Number(startsOn.slice(8, 10)));
  const weekday = new Date(start).getUTCDay();
  const untilMonday = weekday === 1 ? 0 : weekday === 0 ? 1 : 8 - weekday;
  return new Date(start + untilMonday * DAY_MS + 12 * HOUR_MS);
}

export function utcDate(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

export function saoPauloDate(instant: Date): string {
  return utcDate(instant);
}

export function portalWeekView(now: Date, counts: PortalWeekCounts = EMPTY_PORTAL_WEEK): PortalWeekView {
  const first = firstRankingInstant();
  const beforeFirst = now.getTime() < first.getTime();
  const weekNumber = beforeFirst ? null : weekInProgress(now);
  const weekTotal = seasonMondayCount();
  const slot = weekNumber == null ? null : Math.min(Math.max(weekNumber, 1), weekTotal);
  const marks: WeekMark[] = Array.from({ length: weekTotal }, (_, index) => {
    const n = index + 1;
    if (slot == null) return beforeFirst ? "ahead" : "done";
    if (n < slot) return "done";
    if (n === slot) return "current";
    return "ahead";
  });
  return {
    beforeFirst,
    weekNumber: slot,
    weekTotal,
    firstRankingIso: utcDate(first),
    marks,
    coverWeek: slot != null && slot > 1 ? slot - 1 : 1,
    counts,
  };
}

type Round = { isoYear?: unknown; isoWeek?: unknown };

function sameWeek(round: Round | undefined, week: { isoYear: number; isoWeek: number }): boolean {
  return round?.isoYear === week.isoYear && round?.isoWeek === week.isoWeek;
}

function read(content: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(content) as unknown;
    return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Week strip numbers from the public log alone.
 * Waves are this week's submissions, minus a later withdrawal of the same entry.
 * Placements are the places on the opened ballots once judging has opened them,
 * and until then the `count` of each ballot's latest commitment (the log hides the places during the week).
 * Judges are the distinct public names on those openings. Before the ballots open, the log names no judge,
 * so the figure is the number of latest commitments — one per judge per round.
 * `events` must be in log order.
 */
export function countPortalWeek(
  events: readonly { type: string; content: string }[],
  week: { isoYear: number; isoWeek: number } | null,
): PortalWeekCounts {
  if (!week) return { ...EMPTY_PORTAL_WEEK };
  const submissions = new Set<string>();
  const withdrawn = new Set<string>();
  const commits: { commitment: string; replaces: string | null; count: number }[] = [];
  const openings: { judge: string; roundKey: string; items: number }[] = [];

  for (const event of events) {
    const content = read(event.content);
    if (!content) continue;
    if (event.type === "wave_withdrawal" && typeof content.entry === "string") withdrawn.add(content.entry);
    if (event.type === "submission" && sameWeek(content.round as Round | undefined, week) && typeof content.entry === "string") {
      submissions.add(content.entry);
    }
    if (event.type === "ballot_commitment" && sameWeek(content.round as Round | undefined, week)) {
      if (typeof content.commitment !== "string" || typeof content.count !== "number") continue;
      commits.push({
        commitment: content.commitment,
        replaces: typeof content.replaces === "string" ? content.replaces : null,
        count: content.count,
      });
    }
    if (event.type === "ballot_opening" && sameWeek(content.round as Round | undefined, week)) {
      let items = 0;
      if (typeof content.ballot === "string") {
        const ballot = read(content.ballot);
        items = Array.isArray(ballot?.items) ? ballot.items.length : 0;
      }
      openings.push({
        judge: typeof content.judge === "string" ? content.judge : "",
        roundKey: JSON.stringify(content.round),
        items,
      });
    }
  }

  let waves = 0;
  for (const entry of submissions) if (!withdrawn.has(entry)) waves += 1;

  if (openings.length > 0) {
    const latest = new Map<string, (typeof openings)[number]>();
    for (const opening of openings) latest.set(`${opening.judge}|${opening.roundKey}`, opening);
    let placements = 0;
    const judges = new Set<string>();
    for (const opening of latest.values()) {
      placements += opening.items;
      if (opening.judge) judges.add(opening.judge);
    }
    return { waves, placements, judges: judges.size };
  }

  const replaced = new Set(commits.flatMap((row) => (row.replaces ? [row.replaces] : [])));
  const active = commits.filter((row) => row.count > 0 && !replaced.has(row.commitment));
  return {
    waves,
    placements: active.reduce((sum, row) => sum + row.count, 0),
    judges: active.length,
  };
}
