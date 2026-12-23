import { envelopeSponsorsFor } from "@/lib/envelope-sponsors";
import { coverSlugFromReading, type StoredCoverReading } from "@/lib/pool-tube-recheck";
import { seasonWeekNumber, weekTitle } from "@/lib/nomenclature";
import type { EnvelopeRenderSpec } from "@/lib/envelope-render";

/**
 * Cover name: the submitted modality, unless a clear reading shows a Pool Tube wave with no tube.
 * The ranking modality stays the one the surfer chose (Constitution Art. 9). The cover name is display only.
 */
export function approvedModalitySlug(entry: {
  themeSlug: string;
  coverReading?: StoredCoverReading | null;
}): string {
  return coverSlugFromReading(entry.themeSlug, entry.coverReading ?? null);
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
  modalityCheck?: string | null;
  modalityNote?: string | null;
  coverReading?: StoredCoverReading | null;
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
