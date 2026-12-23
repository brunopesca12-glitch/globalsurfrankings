import { envelopeSponsorsFor } from "@/lib/envelope-sponsors";
import { seasonWeekNumber, weekTitle } from "@/lib/nomenclature";
import type { EnvelopeRenderSpec } from "@/lib/envelope-render";

/**
 * Cover modality: the modality on the entry record. After the robot or the desk clears a wave, that is the
 * approved modality. The robot never moves a wave into another modality (Constitution Art. 9).
 */
export function approvedModalitySlug(entry: { themeSlug: string; reviewStatus?: string | null }): string {
  return entry.themeSlug;
}

/**
 * What the automatic envelope of one stored wave shows (item 11, Bruno 15/12): the cover carries the column-2 week
 * name of the approved modality and the wave's own week and season.
 * The stored file is the main-ranking envelope: league layers only, never the sub-ranking card (Art. 32).
 */
export function envelopeSpecForEntry(entry: {
  themeSlug: string;
  isoYear: number;
  isoWeek: number;
  seasonVintage: number;
  seasonStartsOn: Date | string;
  reviewStatus?: string | null;
  subRankingTag?: string | null;
  context?: "main" | "sub-ranking";
}): EnvelopeRenderSpec {
  const startsOn =
    typeof entry.seasonStartsOn === "string" ? entry.seasonStartsOn.slice(0, 10) : entry.seasonStartsOn.toISOString().slice(0, 10);
  const themeSlug = approvedModalitySlug(entry);
  const context = entry.context === "sub-ranking" ? "sub-ranking" : "main";
  const sponsors = envelopeSponsorsFor({ themeSlug, subRankingTag: entry.subRankingTag, context });
  return {
    cover: {
      title: weekTitle(themeSlug, sponsors.modalitySponsor),
      week: seasonWeekNumber(entry.isoYear, entry.isoWeek, startsOn),
      season: entry.seasonVintage,
    },
    sponsors,
    context,
  };
}
