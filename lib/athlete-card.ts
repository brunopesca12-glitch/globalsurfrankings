import type { RankingRow } from "@/lib/data";

/** The unified athlete page (Bruno 09/12 10:25): one public address per athlete, from the slug. */
export function athletePagePath(slug: string): string {
  return `/athlete/${encodeURIComponent(slug)}`;
}

/**
 * "Strongest" (Kai's proposal on 10:25, name to be approved by Bruno): the modality where the athlete
 * has the most season points. Null without points. Ties go to the first modality in catalogue order.
 */
export function strongestModality(
  editions: Map<string, Map<string, RankingRow>>,
  athleteId: string,
  order: readonly string[],
): string | null {
  const byTheme = new Map<string, number>();
  for (const [key, bucket] of editions) {
    const row = bucket.get(athleteId);
    if (!row || row.points <= 0) continue;
    const theme = key.split(":")[0]!;
    byTheme.set(theme, (byTheme.get(theme) ?? 0) + row.points);
  }
  let best: string | null = null;
  for (const slug of order) {
    const points = byTheme.get(slug) ?? 0;
    if (points > 0 && (best === null || points > (byTheme.get(best) ?? 0))) best = slug;
  }
  return best;
}

type VisitorEntry = { id: string; status: string; isoYear: number; isoWeek: number; placement: { place: number } | null };

/**
 * What a visitor sees of the waves (Bruno 09/12 10:26, confirmed): placed waves with their video;
 * an unjudged wave only as "entered · result Monday", counted by week, with no modality and no video,
 * so a judge cannot tie a clip to the surfer before Monday.
 */
export function visitorWaves<T extends VisitorEntry>(entries: readonly T[]): {
  placed: T[];
  entered: { isoYear: number; isoWeek: number; count: number }[];
} {
  const placed = entries.filter((entry) => entry.status === "PLACED" && entry.placement);
  const weeks = new Map<string, { isoYear: number; isoWeek: number; count: number }>();
  for (const entry of entries) {
    if (entry.status !== "SUBMITTED" || entry.placement) continue;
    const key = `${entry.isoYear}-${entry.isoWeek}`;
    const week = weeks.get(key) ?? { isoYear: entry.isoYear, isoWeek: entry.isoWeek, count: 0 };
    week.count += 1;
    weeks.set(key, week);
  }
  return { placed, entered: [...weeks.values()].sort((a, b) => b.isoYear - a.isoYear || b.isoWeek - a.isoWeek) };
}
