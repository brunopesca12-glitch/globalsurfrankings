import { COUNTRY_CODES, countryOptions } from "@/lib/countries";
import { normalizeHashtag } from "@/lib/leaderboard";

export type SubRankingKind = "SPOT" | "CREW";

export const SPOT_COLOR = "#1D5FD6";
export const SPOT_BG = "#E9F0FD";
export const CREW_COLOR = "#D9590B";
export const CREW_BG = "#FDF0E6";

/** Six famous Spots created by the league. Pipeline includes Backdoor. */
export const FAMOUS_SPOTS = [
  { tag: "pipeline", placeName: "Pipeline and Backdoor" },
  { tag: "mavericks", placeName: "Mavericks" },
  { tag: "jbay", placeName: "J-Bay" },
  { tag: "teahupoo", placeName: "Teahupo'o" },
  { tag: "nazare", placeName: "Nazaré" },
  { tag: "arpoador", placeName: "Arpoador" },
] as const;

export const FAMOUS_SPOT_TAGS: readonly string[] = FAMOUS_SPOTS.map((spot) => spot.tag);

export const FEATURED_SPOT_SLOTS = 4;
export const FEATURED_CREW_SLOTS = 2;
export const FAMOUS_SPOT_ACTIVITY_WAVES = 5;
export const SUBRANKING_PANEL_ROWS = 8;

export const FEATURED_COUNTRIES = [
  { code: "BR", name: "Brazil" },
  { code: "US", name: "USA" },
  { code: "AU", name: "Australia" },
  { code: "PT", name: "Portugal" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
] as const;

export function famousSpotPlaceName(tag: string): string | null {
  return FAMOUS_SPOTS.find((spot) => spot.tag === normalizeHashtag(tag))?.placeName ?? null;
}

export function isFamousSpotTag(raw: string): boolean {
  return FAMOUS_SPOT_TAGS.includes(normalizeHashtag(raw));
}

export function countryNameKeys(): Set<string> {
  const tags = new Set<string>();
  for (const code of COUNTRY_CODES) tags.add(normalizeHashtag(code));
  for (const option of countryOptions("en")) {
    tags.add(normalizeHashtag(option.name));
    tags.add(normalizeHashtag(option.code));
  }
  tags.add("brazil");
  tags.add("usa");
  tags.add("unitedstates");
  tags.add("australia");
  tags.add("portugal");
  tags.add("france");
  tags.add("japan");
  tags.add("uk");
  tags.add("unitedkingdom");
  return tags;
}

export function isCountrySubrankingTag(raw: string): boolean {
  return countryNameKeys().has(normalizeHashtag(raw.replace(/#/g, "")));
}

export function spotExplainer(placeName: string): string {
  return `Counts only waves surfed at ${placeName}, all modalities, each with its weight.`;
}

export const CREW_EXPLAINER = "Ranked by Global Surfer of the Year.";

export function kindBadgeClass(kind: SubRankingKind): string {
  return kind === "SPOT"
    ? "bg-[#E9F0FD] text-[#1D5FD6]"
    : "bg-[#FDF0E6] text-[#D9590B]";
}
