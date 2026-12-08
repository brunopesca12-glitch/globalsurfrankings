import type { Locale } from "@/lib/locale-path";

/**
 * Desktop placement screen (md and up): the new wave stays on the left, the judge's whole
 * list scrolls on the right like a feed, and a "Place here" gap sits between every two waves,
 * above #1 and below the last. Pure helpers only; the screen is components/StackFeed.tsx.
 *
 * A gap is the place the new wave would take: gap 1 is above #1, gap n + 1 is below #n.
 * This is the same number PlaceBoard already sends as `place`.
 */

export const DESKTOP_QUERY = "(min-width: 768px)";

/** Every gap of a list of `stackLength` waves, top to bottom: 1 .. stackLength + 1. */
export function feedGaps(stackLength: number): number[] {
  const length = Math.max(0, Math.floor(stackLength));
  return Array.from({ length: length + 1 }, (_, index) => index + 1);
}

/** A place the server would accept for this list, or null. */
export function validPlace(place: unknown, stackLength: number): number | null {
  const value = typeof place === "string" && place.trim() !== "" ? Number(place) : place;
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 1 || value > Math.max(0, Math.floor(stackLength)) + 1) return null;
  return value;
}

/**
 * The picked gap is kept per ballot in sessionStorage, so a reload shows the same pick.
 * Only the position is kept. Every watch gate (new wave 10 s, both neighbours) starts again
 * after a reload, exactly as after a new pick.
 */
export function placeStorageKey(ballotId: string): string {
  return `gsr:ballot-place:${ballotId}`;
}

export const FEED_COPY = {
  en: {
    yourList: "Your list",
    waves: (n: number) => (n === 1 ? "1 wave" : `${n} waves`),
    feedHelp: "Scroll your list and play any wave. Click “Place here” where the new wave belongs. You can pick another place at any time.",
    placeHere: "Place here",
    placeHereAt: (place: number, stackLength: number) => `Place the new wave here: ${gapText("en", place, stackLength)}`,
    goesHere: "The new wave goes here",
    pickTop: "At the top, above #1",
    pickBottom: (last: number) => `At the bottom, below #${last}`,
    pickBetween: (above: number, below: number) => `Between #${above} and #${below}`,
    yourPick: "Your pick",
    changePick: "To change it, click another “Place here” in your list.",
    showPick: "Show my pick in the list",
    playHint: "Click play to watch",
  },
  pt: {
    yourList: "Sua lista",
    waves: (n: number) => (n === 1 ? "1 onda" : `${n} ondas`),
    feedHelp: "Role a sua lista e dê play em qualquer onda. Clique em “Colocar aqui” onde a onda nova deve ficar. Você pode escolher outro lugar a qualquer momento.",
    placeHere: "Colocar aqui",
    placeHereAt: (place: number, stackLength: number) => `Colocar a onda nova aqui: ${gapText("pt", place, stackLength)}`,
    goesHere: "A onda nova fica aqui",
    pickTop: "No topo, acima da #1",
    pickBottom: (last: number) => `No fim, abaixo da #${last}`,
    pickBetween: (above: number, below: number) => `Entre a #${above} e a #${below}`,
    yourPick: "Sua escolha",
    changePick: "Para mudar, clique em outro “Colocar aqui” na sua lista.",
    showPick: "Mostrar minha escolha na lista",
    playHint: "Clique no play para ver",
  },
} as const;

/** Where a gap is, in words: top, between two ranks, or bottom. */
export function gapText(locale: Locale, place: number, stackLength: number): string {
  const c = FEED_COPY[locale === "pt" ? "pt" : "en"];
  if (place <= 1) return c.pickTop;
  if (place > stackLength) return c.pickBottom(stackLength);
  return c.pickBetween(place - 1, place);
}
