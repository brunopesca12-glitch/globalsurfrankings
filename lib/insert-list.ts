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

/**
 * Why an empty desk is empty.
 * `none` is the only case with no other surfer's open wave in the current judging week.
 * `same-contest` is Art. 15: open waves exist, all in a modality and division this surfer entered.
 * `already-judged` means those other waves already have this surfer's ballot.
 * `unavailable` means other waves exist but none can be drawn for another reason.
 */
export type EmptyQueueKind = "none" | "same-contest" | "already-judged" | "unavailable";

/** One other surfer's wave in the open judging week, as the existing eligibility check classified it. */
export type EmptyQueueWave = {
  eligible: boolean;
  /** Art. 15: this wave's modality and division is one the surfer already entered. */
  sameContest: boolean;
  /** This surfer already has a ballot for the wave. */
  alreadyJudged: boolean;
};

/**
 * Picks the empty-desk explanation. Does not decide who may judge.
 * The "no other surfer" line is only for a week that really has no other open wave.
 */
export function classifyEmptyQueue(waves: readonly EmptyQueueWave[]): EmptyQueueKind {
  if (waves.length === 0) return "none";
  const blocked = waves.filter((wave) => !wave.eligible);
  if (blocked.length !== waves.length) return "unavailable";
  if (blocked.every((wave) => wave.sameContest)) return "same-contest";
  const unjudged = blocked.filter((wave) => !wave.alreadyJudged);
  if (unjudged.length === 0 && blocked.every((wave) => wave.alreadyJudged)) return "already-judged";
  if (unjudged.length > 0 && unjudged.every((wave) => wave.sameContest)) return "same-contest";
  return "unavailable";
}

const NO_OTHER_WAVE = {
  en: "No other surfer has a wave in the judging week that is open now.",
  pt: "Nenhum outro surfista tem uma onda na semana de julgamento que está aberta agora.",
} as const;

const SAME_CONTEST_WHY = {
  en: "The open waves this week are in the same modality and division you already entered. Under the judging rules, you judge other divisions or modalities. Check back when waves in other divisions or modalities open.",
  pt: "As ondas abertas nesta semana estão na mesma modalidade e divisão em que você já se inscreveu. Pelas regras de julgamento, você julga outras divisões ou modalidades. Volte quando abrirem ondas em outras divisões ou modalidades.",
} as const;

const ALREADY_JUDGED_WHY = {
  en: "You have already judged the other open waves this week. Check back when waves in other divisions or modalities open.",
  pt: "Você já julgou as outras ondas abertas nesta semana. Volte quando abrirem ondas em outras divisões ou modalidades.",
} as const;

const UNAVAILABLE_WHY = {
  en: "Other surfers have open waves this week, but none are available for you to judge right now. Check back when waves in other divisions or modalities open.",
  pt: "Há ondas abertas de outros surfistas nesta semana, mas nenhuma está disponível para você julgar agora. Volte quando abrirem ondas em outras divisões ou modalidades.",
} as const;

function emptyQueueWhy(locale: Locale, kind: EmptyQueueKind): string {
  if (kind === "same-contest") return SAME_CONTEST_WHY[locale];
  if (kind === "already-judged") return ALREADY_JUDGED_WHY[locale];
  if (kind === "unavailable") return UNAVAILABLE_WHY[locale];
  return NO_OTHER_WAVE[locale];
}

/** Why the list is empty, and when the next waves open. Times are always UTC−03. */
export function emptyQueueCopy(
  locale: Locale,
  kind: EmptyQueueKind = "none",
): { title: string; why: string; when: string; action: string } {
  const why = emptyQueueWhy(locale, kind);
  if (locale === "pt") {
    return {
      title: "Não há ondas para colocar agora.",
      why,
      when: "As ondas abrem para julgamento na segunda às 00:00 UTC−03 e ficam abertas até domingo às 23:59 UTC−03. Uma onda enviada depois de sexta às 23:59 UTC−03 espera a próxima segunda às 00:00 UTC−03.",
      action: "Enviar minha onda",
    };
  }
  return {
    title: "No waves to place right now.",
    why,
    when: "Waves open for judging on Monday at 00:00 UTC−03 and stay open until Sunday at 23:59 UTC−03. A wave sent after Friday at 23:59 UTC−03 waits until the next Monday at 00:00 UTC−03.",
    action: "Submit my wave",
  };
}

/**
 * Shown on a held wave when the desk has nothing this surfer can judge.
 * The hold sentence already says how many judgments are left. This says why the desk is empty.
 */
export function heldWithoutEligibleNote(kind: EmptyQueueKind, locale: Locale): string {
  if (locale === "pt") {
    if (kind === "same-contest") {
      return "Agora não há onda que você possa julgar: as ondas abertas nesta semana estão na mesma modalidade e divisão em que você já se inscreveu. Pelas regras, você julga outras divisões ou modalidades. Volte quando elas abrirem.";
    }
    if (kind === "already-judged") {
      return "Você já julgou as outras ondas abertas nesta semana. Volte quando abrirem ondas em outras divisões ou modalidades.";
    }
    if (kind === "unavailable") {
      return "Agora não há onda disponível para você julgar. Volte quando abrirem ondas em outras divisões ou modalidades.";
    }
    return "Nenhum outro surfista tem uma onda aberta nesta semana. Sua onda continua retida até esses julgamentos. Volte quando outro surfista enviar uma onda.";
  }
  if (kind === "same-contest") {
    return "There is no wave you can judge right now: the open waves this week are in the same modality and division you already entered. Under the judging rules, you judge other divisions or modalities. Check back when those open.";
  }
  if (kind === "already-judged") {
    return "You have already judged the other open waves this week. Check back when waves in other divisions or modalities open.";
  }
  if (kind === "unavailable") {
    return "There is no wave available for you to judge right now. Check back when waves in other divisions or modalities open.";
  }
  return "No other surfer has a wave open this week. Your wave stays held until you finish those judgments. Check back when another surfer sends a wave.";
}
