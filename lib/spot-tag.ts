import { normalizeHashtag } from "@/lib/leaderboard";
import { isFamousSpotTag, FAMOUS_SPOTS } from "@/lib/subranking-kinds";
import { isPublicSubrankingTag, isReservedSubrankingTag } from "@/lib/reserved-subranking-tags";

/** Turn a typed place ("Pipeline", "Beyond The Club") into a Spot tag, or null when the name cannot be a Spot. */
export function spotTagFromPlace(place: string): string | null {
  const raw = place.replace(/#/g, " ").replace(/\s+/g, " ").trim();
  if (!raw) return null;
  const folded = normalizeHashtag(raw);
  if (!folded) return null;
  const famous = FAMOUS_SPOTS.find(
    (spot) => spot.tag === folded || normalizeHashtag(spot.placeName) === folded,
  );
  if (famous) return famous.tag;
  if (isReservedSubrankingTag(folded) && !isFamousSpotTag(folded)) return null;
  if (!isPublicSubrankingTag(folded)) return null;
  return folded;
}
