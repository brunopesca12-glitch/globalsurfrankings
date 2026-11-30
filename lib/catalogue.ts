import { BIG_WAVE_NOTE } from "@/lib/big-wave";
import type { CategoryCode } from "@/lib/category";
import { SEASON_ONE } from "@/lib/seasons";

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
};

const ALL = ["OPEN", "MASTERS_40"] as const satisfies readonly CategoryCode[];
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
    oceanOnly: false,
    poolOnly: false,
    proposedDate: false,
    note: "Ocean. Point, reef or beach break.",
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
  },
  {
    slug: "biggest-paddle-in",
    name: "Biggest Paddle-In Wave",
    namePt: "Maior Onda Remada",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: false,
    proposedDate: false,
    note: BIG_WAVE_NOTE,
  },
  {
    slug: "best-small-wave",
    name: "Best Small-Wave Performance",
    namePt: "Melhor Performance em Onda Pequena",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: false,
    proposedDate: false,
    note: "Waist-high maximum.",
  },
  {
    slug: "frontside",
    name: "Frontside Lines",
    namePt: "Linhas de Frontside",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: false,
    proposedDate: false,
    note: "Point break or reef break.",
  },
  {
    slug: "backside",
    name: "Backside Lines",
    namePt: "Linhas de Backside",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: false,
    proposedDate: false,
    note: "Point break or reef break.",
  },
  {
    slug: "wave-pool",
    name: "Wave Pool",
    namePt: "Wave Pool",
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: true,
    proposedDate: false,
    note: "Wave pools only.",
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
