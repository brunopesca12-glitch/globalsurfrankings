import type { Locale } from "@/lib/locale-path";

/** Best-first ids already on the judge's list. `place` is 1-based. */
export type StackRef = { ballotId: string; entryId: string };

/**
 * Clips that must have been served before a list insertion is confirmed.
 * The new wave, the neighbor above, and the neighbor below. A missing end has no neighbor.
 */
export function insertionWatchPairs(
  incoming: StackRef,
  sealed: readonly StackRef[],
  place: number,
): StackRef[] | null {
  const slot = slotNeighbors(sealed.length, place);
  if (!slot) return null;
  const pairs: StackRef[] = [incoming];
  if (slot.above) {
    const above = sealed[place - 2];
    if (!above) return null;
    pairs.push(above);
  }
  if (slot.below) {
    const below = sealed[place - 1];
    if (!below) return null;
    pairs.push(below);
  }
  return pairs;
}

/** Whether this slot has a wave immediately above it and immediately below it. */
export function slotNeighbors(stackLength: number, place: number): { above: boolean; below: boolean } | null {
  if (!Number.isInteger(stackLength) || stackLength < 0) return null;
  if (!Number.isInteger(place) || place < 1 || place > stackLength + 1) return null;
  return { above: place > 1, below: place <= stackLength };
}

/**
 * Confirm stays closed until the new wave and each existing neighbor have been played again.
 * An empty list, the top slot, and the bottom slot have only the neighbors that exist.
 */
export function insertionConfirmReady(input: {
  stackLength: number;
  place: number;
  watchedNew: boolean;
  watchedAbove: boolean;
  watchedBelow: boolean;
}): boolean {
  const slot = slotNeighbors(input.stackLength, input.place);
  if (!slot || !input.watchedNew) return false;
  if (slot.above && !input.watchedAbove) return false;
  if (slot.below && !input.watchedBelow) return false;
  return true;
}

/**
 * Art. 17 on the judge screen. `remaining` is placements still owed, out of three.
 * The completion line is the founder's wording. It is not a new scoring rule.
 */
export function listDutyCounter(remaining: number, hasWave: boolean, locale: Locale): string {
  const owed = Number.isFinite(remaining) ? remaining : 3;
  const placed = owed <= 0 ? 3 : Math.max(0, Math.min(3, 3 - Math.floor(owed)));
  if (locale === "pt") {
    if (placed >= 3) return hasWave ? "3 de 3 — sua onda entrou" : "0 de 3";
    return `${placed} de 3`;
  }
  if (placed >= 3) return hasWave ? "3 of 3 — your wave is in" : "0 of 3";
  return `${placed} of 3`;
}

/** Why the list is empty, and when the next waves open. Times are always UTC−03. */
export function emptyQueueCopy(locale: Locale): { title: string; why: string; when: string; action: string } {
  if (locale === "pt") {
    return {
      title: "Não há ondas para colocar agora.",
      why: "Nenhum outro surfista tem uma onda na semana de julgamento que está aberta agora.",
      when: "As ondas abrem para julgamento na segunda às 00:00 UTC−03 e ficam abertas até domingo às 23:59 UTC−03. Uma onda enviada depois de sexta às 23:59 UTC−03 espera a próxima segunda às 00:00 UTC−03.",
      action: "Enviar minha onda",
    };
  }
  return {
    title: "No waves to place right now.",
    why: "No other surfer has a wave in the judging week that is open now.",
    when: "Waves open for judging on Monday at 00:00 UTC−03 and stay open until Sunday at 23:59 UTC−03. A wave sent after Friday at 23:59 UTC−03 waits until the next Monday at 00:00 UTC−03.",
    action: "Submit my wave",
  };
}
