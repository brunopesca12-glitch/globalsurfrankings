import { BIG_WAVE_NOTE } from "@/lib/big-wave";
import type { CategoryCode } from "@/lib/category";
import { SEASON_ONE } from "@/lib/seasons";

export type SizeLevel = "small" | "medium" | "large";

/**
 * What the automatic vision check looks at for one title (Kai 08/12 15:12).
 * Only the criteria a title declares are checked. Every refusal needs a sure reading (lib/desk-rules.ts); anything else waits for the desk.
 * A criterion that is left out is not checked.
 */
export type ThemeCriteria = {
  /** Where the wave is ridden. */
  setting: "ocean" | "pool";
  /** The clip must hold the whole ride (a surfer still riding in the last frame is cut off). */
  completeRide: boolean;
  /** Refuse a wave read smaller than this. */
  minSize?: SizeLevel;
  /** Refuse a wave read bigger than this. */
  maxSize?: SizeLevel;
  /** Refuse a wave that breaks the other way (surfer's own left or right). */
  direction?: "left" | "right";
  /** Refuse a ride read as the other stance. */
  stance?: "frontside" | "backside";
};

export type ThemeDefinition = {
  slug: string;
  name: string;
  namePt: string;
  finaleOn: string;
  categories: readonly CategoryCode[];
  oceanOnly: boolean;
  poolOnly: boolean;
  proposedDate: boolean;
  note: string;
  criteria: ThemeCriteria;
};

/** Season One divisions (items 9, 9b, 9c): Open, Masters 40+, 50+, 60+, sub-18, sub-15. */
const ALL = ["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60", "U18", "U15"] as const satisfies readonly CategoryCode[];
/** Big wave stays 18+ only (Art. 7 §3), so sub-18 and sub-15 do not exist there (item 9c). */
const ADULT_ONLY = ["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60"] as const satisfies readonly CategoryCode[];
const SEASON_END = SEASON_ONE.endsOn;

/**
 * Season One: seven titles, four divisions each, 1 January 2027 – 31 October 2027.
 * Every title runs the whole season. Champions are crowned after 31 October 2027.
 */
export const THEMES: readonly ThemeDefinition[] = [
  {
    slug: "best-tube",
    name: "Best Tube",
    namePt: "Melhor Tubo",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: "Ocean. Point, reef or beach break.",
    criteria: { setting: "ocean", completeRide: true },
  },
  {
    slug: "best-aerial",
    name: "Best Aerial",
    namePt: "Melhor Aéreo",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: "Ocean only.",
    criteria: { setting: "ocean", completeRide: true },
  },
  {
    slug: "biggest-paddle-in",
    name: "Biggest Paddle-In Wave",
    namePt: "Maior Onda Remada",
    finaleOn: SEASON_END,
    categories: ADULT_ONLY,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: BIG_WAVE_NOTE,
    criteria: { setting: "ocean", completeRide: true, minSize: "medium" },
  },
  {
    slug: "best-small-wave",
    name: "Best Small-Wave Performance",
    namePt: "Melhor Performance em Onda Pequena",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: "Waist-high maximum.",
    // Kai 08/12 15:37: the maximum is shoulder height (~1.2 m face). The vision size "large" is well overhead, so only "large" is refused.
    criteria: { setting: "ocean", completeRide: true, maxSize: "medium" },
  },
  {
    slug: "frontside",
    name: "Frontside Lines",
    namePt: "Linhas de Frontside",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: "Point break or reef break.",
    criteria: { setting: "ocean", completeRide: true, stance: "frontside" },
  },
  {
    slug: "backside",
    name: "Backside Lines",
    namePt: "Linhas de Backside",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: "Point break or reef break.",
    criteria: { setting: "ocean", completeRide: true, stance: "backside" },
  },
  {
    slug: "wave-pool",
    name: "Pool Ride",
    namePt: "Pool Ride",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: true,
    proposedDate: false,
    note: "Pool rides only.",
    criteria: { setting: "pool", completeRide: true },
  },
];

/** Former catalogue events. They are not judged or ranked in Season One. */
export const FUTURE_THEMES = [
  "Best Beachbreak",
  "Best Cutback",
  "Big Wave of the Year",
  "Most Powerful Rails",
  "Most Elegant (Twin Fin)",
] as const;

export const SEASON_SLUGS: readonly string[] = THEMES.map((theme) => theme.slug);

export const DEMO_THEME_SLUG = "best-tube";

export function themeBySlug(slug: string): ThemeDefinition | undefined {
  return THEMES.find((theme) => theme.slug === slug);
}

export function themesFor(category: string): ThemeDefinition[] {
  return THEMES.filter((theme) => (theme.categories as readonly string[]).includes(category));
}

export function themeAllowsCategory(
  theme: { categories: readonly CategoryCode[] },
  category: string,
): boolean {
  return (theme.categories as readonly string[]).includes(category);
}
