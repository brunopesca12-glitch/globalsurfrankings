import { saoPauloToday } from "../lib/age";
import { judgingWeek } from "../lib/iso-week";
import { entryVintage, PRESEASON } from "../lib/seasons";

export type SeedStagingTarget = {
  isoYear: number;
  isoWeek: number;
  vintage: number;
  /** Which season row created by the seed owns the entries and their themes. */
  season: "preseason" | "official";
};

/**
 * The week and season the judge queue draws at `now`.
 * `judgingWeek` is the same clock as `entryInOpenJudgingWeek`.
 * The season vintage is the São Paulo day of that same instant, matching `loadJudgeContext`.
 */
export function seedStagingTarget(now: Date): SeedStagingTarget {
  const week = judgingWeek(now);
  const vintage = entryVintage(saoPauloToday(now));
  return {
    isoYear: week.isoYear,
    isoWeek: week.isoWeek,
    vintage,
    season: vintage === PRESEASON.vintage ? "preseason" : "official",
  };
}
