import { seasonWeekNumber, weekTitle } from "@/lib/nomenclature";
import type { EnvelopeRenderSpec } from "@/lib/envelope-render";

/**
 * What the automatic envelope of one stored wave shows (item 11, Bruno 15/12): the cover carries the column-2 week
 * name of the wave's modality and the wave's own week and season.
 * No sponsor exists in data at launch, so no sponsor is passed; the stored file is the main-ranking envelope, which
 * carries only the league's layers and never the sub-ranking card (Art. 32, 15/12 15:00).
 */
export function envelopeSpecForEntry(entry: {
  themeSlug: string;
  isoYear: number;
  isoWeek: number;
  seasonVintage: number;
  seasonStartsOn: Date | string;
}): EnvelopeRenderSpec {
  const startsOn =
    typeof entry.seasonStartsOn === "string" ? entry.seasonStartsOn.slice(0, 10) : entry.seasonStartsOn.toISOString().slice(0, 10);
  return {
    cover: {
      title: weekTitle(entry.themeSlug),
      week: seasonWeekNumber(entry.isoYear, entry.isoWeek, startsOn),
      season: entry.seasonVintage,
    },
    context: "main",
  };
}
