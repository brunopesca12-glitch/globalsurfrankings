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

export type ThemeGroup = "ocean" | "pool";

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
  oneLiner: string;
  oneLinerPt: string;
  weight: 1 | 1.25 | 0.75;
  group: ThemeGroup;
  adultOnly: boolean;
  criteria: ThemeCriteria;
};

/** Season One divisions (items 9, 9b, 9c): Open, Masters 40+, 50+, 60+, sub-18, sub-15. */
const ALL = ["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60", "U18", "U15"] as const satisfies readonly CategoryCode[];
/** 18+ modalities (Art. 7 §3): Step-Off Tube, Big Wave Paddle-In, Big Wave Tow-In. */
const ADULT_ONLY = ["OPEN", "MASTERS_40", "MASTERS_50", "MASTERS_60"] as const satisfies readonly CategoryCode[];
const SEASON_END = SEASON_ONE.endsOn;

function ocean(
  partial: Omit<ThemeDefinition, "finaleOn" | "oceanOnly" | "poolOnly" | "proposedDate" | "group" | "note" | "categories" | "adultOnly"> & {
    adultOnly?: boolean;
  },
): ThemeDefinition {
  const adultOnly = Boolean(partial.adultOnly);
  return {
    ...partial,
    finaleOn: SEASON_END,
    categories: adultOnly ? ADULT_ONLY : ALL,
    oceanOnly: true,
    poolOnly: false,
    proposedDate: false,
    note: partial.oneLiner,
    group: "ocean",
    adultOnly,
  };
}

function pool(
  partial: Omit<ThemeDefinition, "finaleOn" | "oceanOnly" | "poolOnly" | "proposedDate" | "group" | "note" | "categories" | "adultOnly" | "weight">,
): ThemeDefinition {
  return {
    ...partial,
    finaleOn: SEASON_END,
    categories: ALL,
    oceanOnly: false,
    poolOnly: true,
    proposedDate: false,
    note: partial.oneLiner,
    group: "pool",
    adultOnly: false,
    weight: 0.75,
  };
}

/**
 * Season One: seventeen modalities (13 Ocean + 4 Pool), 1 January 2027 – 31 October 2027.
 * Every modality runs the whole season. Champions are named after 31 October 2027.
 */
export const THEMES: readonly ThemeDefinition[] = [
  ocean({
    slug: "tube",
    name: "Tube",
    namePt: "Tubo",
    oneLiner: "Any tube in the ocean: point, reef or beach break. Judged on depth, time inside and the exit.",
    oneLinerPt: "Qualquer tubo no oceano: point, reef ou beach break. Julgado pela profundidade, tempo dentro e saída.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true },
  }),
  ocean({
    slug: "tube-of-consequence",
    name: "Tube of Consequence",
    namePt: "Tubo de Consequência",
    oneLiner: "A tube over shallow reef or rock, where a fall means injury. Judged on depth, time inside, the exit and the risk.",
    oneLinerPt: "Um tubo sobre reef raso ou pedra, onde uma queda significa lesão. Julgado pela profundidade, tempo dentro, saída e risco.",
    weight: 1.25,
    criteria: { setting: "ocean", completeRide: true },
  }),
  ocean({
    slug: "step-off-tube",
    name: "Step-Off Tube",
    namePt: "Tubo de Step-Off",
    oneLiner: "A tube entered from a tow rope or a ski step-off. Judged on depth, time inside, the exit and the risk. 18+.",
    oneLinerPt: "Um tubo entrado por corda de reboque ou step-off de ski. Julgado pela profundidade, tempo dentro, saída e risco. 18+.",
    weight: 1.25,
    adultOnly: true,
    criteria: { setting: "ocean", completeRide: true },
  }),
  ocean({
    slug: "frontside-lines",
    name: "Frontside Lines",
    namePt: "Linhas de Frontside",
    oneLiner: "Point or reef break, surfer facing the wave. Judged on the line from start to end: speed, power, flow.",
    oneLinerPt: "Point ou reef, surfista de frente para a onda. Julgado pela linha do início ao fim: velocidade, potência, fluidez.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true, stance: "frontside" },
  }),
  ocean({
    slug: "big-frontside-lines",
    name: "Big Frontside Lines",
    namePt: "Linhas Grandes de Frontside",
    oneLiner: "Point or reef break, overhead or bigger, surfer facing the wave. Judged on the line and the commitment at that size.",
    oneLinerPt: "Point ou reef, overhead ou maior, surfista de frente para a onda. Julgado pela linha e pelo comprometimento nesse tamanho.",
    weight: 1.25,
    criteria: { setting: "ocean", completeRide: true, stance: "frontside", minSize: "medium" },
  }),
  ocean({
    slug: "backside-lines",
    name: "Backside Lines",
    namePt: "Linhas de Backside",
    oneLiner: "Point or reef break, surfer with the back to the wave. Judged on the line from start to end: speed, power, flow.",
    oneLinerPt: "Point ou reef, surfista de costas para a onda. Julgado pela linha do início ao fim: velocidade, potência, fluidez.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true, stance: "backside" },
  }),
  ocean({
    slug: "big-backside-lines",
    name: "Big Backside Lines",
    namePt: "Linhas Grandes de Backside",
    oneLiner: "Point or reef break, overhead or bigger, surfer with the back to the wave. Judged on the line and the commitment at that size.",
    oneLinerPt: "Point ou reef, overhead ou maior, surfista de costas para a onda. Julgado pela linha e pelo comprometimento nesse tamanho.",
    weight: 1.25,
    criteria: { setting: "ocean", completeRide: true, stance: "backside", minSize: "medium" },
  }),
  ocean({
    slug: "beach-break",
    name: "Beach Break",
    namePt: "Beach Break",
    oneLiner: "Any beach-break wave, any size. Judged on the whole wave.",
    oneLinerPt: "Qualquer onda de beach break, qualquer tamanho. Julgada pela onda inteira.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true },
  }),
  ocean({
    slug: "overhead-beach-break",
    name: "Overhead Beach Break",
    namePt: "Beach Break Overhead",
    oneLiner: "Beach break, wave face above the surfer's head. Judged on the whole wave at that size.",
    oneLinerPt: "Beach break, face da onda acima da cabeça do surfista. Julgada pela onda inteira nesse tamanho.",
    weight: 1.25,
    criteria: { setting: "ocean", completeRide: true, minSize: "medium" },
  }),
  ocean({
    slug: "small-beach-break",
    name: "Small Beach Break",
    namePt: "Beach Break Pequeno",
    oneLiner: "Beach break, wave face no higher than the surfer's waist. Judged on what the surfer gets out of a small wave.",
    oneLinerPt: "Beach break, face da onda até a cintura do surfista em pé. Julgada pelo que o surfista tira de uma onda pequena.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true, maxSize: "medium" },
  }),
  ocean({
    slug: "aerial",
    name: "Aerial",
    namePt: "Aéreo",
    oneLiner: "Ocean only. Judged on the air: height, rotation and landing.",
    oneLinerPt: "Só oceano. Julgado pelo aéreo: altura, rotação e aterrissagem.",
    weight: 1,
    criteria: { setting: "ocean", completeRide: true },
  }),
  ocean({
    slug: "big-wave-paddle-in",
    name: "Big Wave Paddle-In",
    namePt: "Onda Grande Remada",
    oneLiner: "The biggest wave caught by paddling. No tow-in. 18+. Judged on size and commitment.",
    oneLinerPt: "A maior onda pega de remada. Sem reboque. 18+. Julgada pelo tamanho e pelo comprometimento.",
    weight: 1.25,
    adultOnly: true,
    criteria: { setting: "ocean", completeRide: true, minSize: "medium" },
  }),
  ocean({
    slug: "big-wave-tow-in",
    name: "Big Wave Tow-In",
    namePt: "Onda Grande de Reboque",
    oneLiner: "The biggest wave caught on a tow. 18+. Judged on size and commitment.",
    oneLinerPt: "A maior onda pega de reboque. 18+. Julgada pelo tamanho e pelo comprometimento.",
    weight: 1.25,
    adultOnly: true,
    criteria: { setting: "ocean", completeRide: true, minSize: "medium" },
  }),
  pool({
    slug: "pool-tube",
    name: "Pool Tube",
    namePt: "Tubo de Piscina",
    oneLiner: "A tube in a wave pool. Judged on depth, time inside and the exit.",
    oneLinerPt: "Um tubo em piscina de ondas. Julgado pela profundidade, tempo dentro e saída.",
    criteria: { setting: "pool", completeRide: true },
  }),
  pool({
    slug: "pool-frontside-lines",
    name: "Pool Frontside Lines",
    namePt: "Linhas de Frontside na Piscina",
    oneLiner: "Wave pool, surfer facing the wave. Judged on the line: speed, power, flow.",
    oneLinerPt: "Piscina de ondas, surfista de frente para a onda. Julgado pela linha: velocidade, potência, fluidez.",
    criteria: { setting: "pool", completeRide: true, stance: "frontside" },
  }),
  pool({
    slug: "pool-backside-lines",
    name: "Pool Backside Lines",
    namePt: "Linhas de Backside na Piscina",
    oneLiner: "Wave pool, surfer with the back to the wave. Judged on the line: speed, power, flow.",
    oneLinerPt: "Piscina de ondas, surfista de costas para a onda. Julgado pela linha: velocidade, potência, fluidez.",
    criteria: { setting: "pool", completeRide: true, stance: "backside" },
  }),
  pool({
    slug: "pool-aerial",
    name: "Pool Aerial",
    namePt: "Aéreo de Piscina",
    oneLiner: "Wave pool. Judged on the air: height, rotation and landing.",
    oneLinerPt: "Piscina de ondas. Julgado pelo aéreo: altura, rotação e aterrissagem.",
    criteria: { setting: "pool", completeRide: true },
  }),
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

export const OCEAN_THEMES = THEMES.filter((theme) => theme.group === "ocean");
export const POOL_THEMES = THEMES.filter((theme) => theme.group === "pool");

/** Demo board slug. Sub-ranking routes must not use this as a ranking source. */
export const DEMO_THEME_SLUG = "tube";

export const ADULT_ONLY_SLUGS: readonly string[] = THEMES.filter((theme) => theme.adultOnly).map((theme) => theme.slug);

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

export function modalityWeight(slug: string): number {
  return themeBySlug(slug)?.weight ?? 1;
}

export function weightLabel(weight: number): string {
  if (weight === 1.25) return "×1.25";
  if (weight === 0.75) return "×0.75";
  return "×1";
}

export function isAdultOnlyModality(slug: string | null | undefined): boolean {
  return ADULT_ONLY_SLUGS.includes((slug ?? "").trim().toLowerCase());
}
