/**
 * Desktop judging UX (screens 1–13). Pure copy and the pair-walk.
 * A neighbor answer is kept and reused. There is no round cap.
 * The new wave is watched again, in full, on the second pair of a placement.
 */

export type Locale = "en" | "pt";

export type Answer = "neighbor" | "incoming";

export type PairSlot = "above" | "below";

export type DeskPhase =
  | {
      kind: "watch";
      slot: PairSlot;
      neighborId: string;
      neighborRank: number;
      pair: 1 | 2;
      total: 1 | 2;
      /** Pair 2 (the lower neighbor) watches the new wave again, even if pair 1 already did. */
      rewatchIncoming: boolean;
    }
  | { kind: "confirm"; place: number }
  | { kind: "disagree"; picked: number; implied: number; reason: PairSlot };

export function placeOrdinal(place: number, locale: Locale): string {
  if (locale === "pt") return `${place}º`;
  const mod100 = place % 100;
  const mod10 = place % 10;
  const suffix =
    mod100 >= 11 && mod100 <= 13 ? "th" : mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th";
  return `${place}${suffix}`;
}

/** The new wave is never a comparable neighbor. Same `id` or `entryId` is dropped. */
export function comparableStack<T extends { id: string; entryId?: string }>(
  stack: readonly T[],
  incomingId: string | undefined,
): T[] {
  if (!incomingId) return [...stack];
  return stack.filter((row) => row.id !== incomingId && row.entryId !== incomingId);
}

export function neighborsAt(
  stack: readonly { id: string; entryId?: string }[],
  place: number,
  incomingId?: string,
): { above: { id: string; rank: number } | null; below: { id: string; rank: number } | null } | null {
  const list = comparableStack(stack, incomingId);
  if (!Number.isInteger(place) || place < 1 || place > list.length + 1) return null;
  const above = place > 1 ? { id: list[place - 2]!.id, rank: place - 1 } : null;
  const below = place <= list.length ? { id: list[place - 1]!.id, rank: place } : null;
  if (incomingId && (above?.id === incomingId || below?.id === incomingId)) return null;
  return { above, below };
}

/**
 * What the full-screen comparison shows for this slot and the answers already given.
 * An answered neighbor is not asked again. A contradictory answer moves the slot;
 * the walk continues with no round cap.
 */
export function deskPhase(
  stack: readonly { id: string; entryId?: string }[],
  place: number,
  answers: Readonly<Record<string, Answer>>,
  incomingId?: string,
): DeskPhase | null {
  const list = comparableStack(stack, incomingId);
  const ends = neighborsAt(list, place, incomingId);
  if (!ends) return null;
  const pairs: { slot: PairSlot; id: string; rank: number }[] = [];
  if (ends.above) pairs.push({ slot: "above", id: ends.above.id, rank: ends.above.rank });
  if (ends.below) pairs.push({ slot: "below", id: ends.below.id, rank: ends.below.rank });
  if (pairs.some((pair) => incomingId != null && pair.id === incomingId)) return null;
  if (pairs.length === 0) return { kind: "confirm", place };

  for (let index = 0; index < pairs.length; index += 1) {
    const pair = pairs[index]!;
    if (incomingId != null && pair.id === incomingId) return null;
    const answer = answers[pair.id];
    if (answer == null) {
      return {
        kind: "watch",
        slot: pair.slot,
        neighborId: pair.id,
        neighborRank: pair.rank,
        pair: (index + 1) as 1 | 2,
        total: pairs.length as 1 | 2,
        rewatchIncoming: index === 1,
      };
    }
    const agrees = pair.slot === "above" ? answer === "neighbor" : answer === "incoming";
    if (!agrees) {
      const implied = Math.max(1, Math.min(list.length + 1, pair.slot === "above" ? pair.rank : pair.rank + 1));
      return { kind: "disagree", picked: place, implied: implied === place ? (pair.slot === "above" ? place - 1 : place + 1) : implied, reason: pair.slot };
    }
  }
  return { kind: "confirm", place };
}

export function compareSlotLabel(place: number, stackLength: number, locale: Locale): string {
  if (stackLength === 0) return locale === "pt" ? "Colocar como nº 1" : "Place as #1";
  if (place <= 1) return locale === "pt" ? "Comparar com a #1 →" : "Compare with #1 →";
  if (place > stackLength) {
    return locale === "pt" ? `Comparar com a #${stackLength} →` : `Compare with #${stackLength} →`;
  }
  return locale === "pt"
    ? `Comparar com a #${place - 1} e a #${place} →`
    : `Compare with #${place - 1} and #${place} →`;
}

export function pickPlaceLabel(locale: Locale): string {
  return locale === "pt" ? "Escolha um lugar na sua lista" : "Pick a place in your list";
}

export function goesHereLabel(place: number, locale: Locale): string {
  return locale === "pt" ? `A ONDA NOVA VAI AQUI · vira #${place}` : `NEW WAVE GOES HERE · becomes #${place}`;
}

export function placeHereHover(locale: Locale): string {
  return locale === "pt" ? "+ colocar aqui" : "+ place here";
}

/** How long the "Placed Nth · Undo" notice stays on screen 1. */
export const PLACED_TOAST_MS = 5000;

export function placedToast(place: number, locale: Locale): string {
  return locale === "pt" ? `Colocada em ${placeOrdinal(place, "pt")}` : `Placed ${placeOrdinal(place, "en")}`;
}

export type ContextChip = { label: string; tone: "dim" | "lit" | "new" };

/** Up to two ranks above the slot, NEW, and up to two ranks below. The pair on screen is lit. */
export function contextChips(stackLength: number, place: number, litRank: number | null, locale: Locale): ContextChip[] {
  const chips: ContextChip[] = [];
  if (place - 2 >= 1) chips.push({ label: `#${place - 2}`, tone: place - 2 === litRank ? "lit" : "dim" });
  if (place - 1 >= 1) chips.push({ label: `#${place - 1}`, tone: place - 1 === litRank ? "lit" : "dim" });
  chips.push({ label: locale === "pt" ? "NOVA" : "NEW", tone: "new" });
  if (place <= stackLength) chips.push({ label: `#${place}`, tone: place === litRank ? "lit" : "dim" });
  if (place + 1 <= stackLength) chips.push({ label: `#${place + 1}`, tone: place + 1 === litRank ? "lit" : "dim" });
  return chips;
}

export function confirmTitle(place: number, locale: Locale): string {
  return locale === "pt" ? `A onda nova vai para o ${placeOrdinal(place, "pt")}` : `The new wave goes ${placeOrdinal(place, "en")}`;
}

export function confirmSummary(place: number, stackLength: number, locale: Locale): string {
  const hasAbove = place > 1;
  const hasBelow = place <= stackLength;
  if (locale === "pt") {
    if (hasAbove && hasBelow) return `Pior que a #${place - 1}, melhor que a #${place} — suas respostas batem com a sua escolha.`;
    if (hasAbove) return `Pior que a #${place - 1} — suas respostas batem com a sua escolha.`;
    return `Melhor que a #${place} — suas respostas batem com a sua escolha.`;
  }
  if (hasAbove && hasBelow) return `Worse than #${place - 1}, better than #${place} — your answers match your pick.`;
  if (hasAbove) return `Worse than #${place - 1} — your answers match your pick.`;
  return `Better than #${place} — your answers match your pick.`;
}

export function frameCaption(kind: "above" | "new" | "below", place: number, locale: Locale): string {
  if (kind === "new") {
    return locale === "pt" ? `Onda nova · ${placeOrdinal(place, "pt")}` : `New wave · ${placeOrdinal(place, "en")}`;
  }
  if (kind === "above") {
    const rank = place - 1;
    return locale === "pt" ? `#${rank} · continua em ${placeOrdinal(rank, "pt")}` : `#${rank} · stays ${placeOrdinal(rank, "en")}`;
  }
  return locale === "pt" ? `#${place} · vira ${placeOrdinal(place + 1, "pt")}` : `#${place} · becomes ${placeOrdinal(place + 1, "en")}`;
}

export function watchMark(done: boolean, locale: Locale): string {
  if (done) return locale === "pt" ? "✓ assistida" : "✓ watched";
  return locale === "pt" ? "assistindo…" : "watching…";
}

export function answerLabel(side: "neighbor" | "incoming", rank: number, ready: boolean, locale: Locale): string {
  if (!ready) return locale === "pt" ? "Assista às duas para responder" : "Watch both to answer";
  if (side === "neighbor") return locale === "pt" ? `#${rank} é melhor` : `#${rank} is better`;
  return locale === "pt" ? "A onda nova é melhor" : "The new wave is better";
}

export function compareHeading(slot: "above" | "below" | "new", rank: number, locale: Locale): string {
  if (slot === "new") return locale === "pt" ? "Onda nova" : "New wave";
  if (slot === "above") return locale === "pt" ? `#${rank} · a onda de cima` : `#${rank} · the wave above`;
  return locale === "pt" ? `#${rank} · a onda de baixo` : `#${rank} · the wave below`;
}

export function compareStep(pair: number, total: number, category: string, locale: Locale): string {
  return locale === "pt" ? `Comparar ${pair} de ${total} · ${category}` : `Compare ${pair} of ${total} · ${category}`;
}

export function confirmStep(category: string, locale: Locale): string {
  return locale === "pt" ? `Sua escolha · ${category}` : `Your pick · ${category}`;
}

export function listCountLabel(count: number, locale: Locale): string {
  if (locale === "pt") return count === 1 ? "1 onda · role" : `${count} ondas · role`;
  return count === 1 ? "1 wave · scroll" : `${count} waves · scroll`;
}

export function dutyLine(toward: number, locale: Locale): string {
  const n = Math.max(0, Math.min(3, Math.floor(toward)));
  return locale === "pt" ? `${n} de 3 para o próximo envio` : `${n} of 3 for your next entry`;
}

export function leaveForLaterLabel(locale: Locale): string {
  return locale === "pt" ? "Sair por enquanto" : "Leave for later";
}

export function leaveForLaterHref(locale: Locale): string {
  return locale === "pt" ? "/pt" : "/";
}

/** After a seal, how many of the 3 placements toward the next entry are saved. */
export function savedJudgmentsLine(toward: number, locale: Locale): string {
  const saved = Math.max(0, Math.min(3, Math.floor(toward)));
  const left = 3 - saved;
  if (saved <= 0) {
    return locale === "pt" ? "3 julgamentos ficam para quando você quiser" : "3 judgments left whenever you're ready";
  }
  if (left <= 0) {
    return locale === "pt" ? "3 de 3 salvos" : "3 of 3 saved";
  }
  if (locale === "pt") {
    const stay = left === 1 ? "fica" : "ficam";
    return `${saved} de 3 salvos · ${left} ${stay} para quando você quiser`;
  }
  return `${saved} of 3 saved · ${left} left whenever you're ready`;
}

/**
 * ← prefers the neighbor, → prefers the new wave, and only once both clips of this pair
 * have played to the end. Escape leaves fullscreen and does not answer.
 */
export function compareKeyAction(
  key: string,
  ready: boolean,
  fullscreen: boolean,
): "neighbor" | "incoming" | "exit" | null {
  if (key === "Escape" && fullscreen) return "exit";
  if (!ready) return null;
  if (key === "ArrowLeft") return "neighbor";
  if (key === "ArrowRight") return "incoming";
  return null;
}

export function disagreeCopy(
  phase: Extract<DeskPhase, { kind: "disagree" }>,
  locale: Locale,
): { title: string; body: string; move: string; back: string } {
  const said = placeOrdinal(phase.implied, locale).toUpperCase();
  const picked = placeOrdinal(phase.picked, locale).toUpperCase();
  const move =
    locale === "pt"
      ? `Mover para o ${placeOrdinal(phase.implied, "pt")} e comparar`
      : `Move it to ${placeOrdinal(phase.implied, "en")} and compare`;
  const back = locale === "pt" ? "Voltar à minha lista" : "Back to my list";
  if (locale === "pt") {
    const body =
      phase.reason === "below"
        ? `Você escolheu entre #${phase.picked - 1} e #${phase.picked}, e depois disse que #${phase.picked} é melhor que a onda nova.`
        : `Você escolheu entre #${Math.max(1, phase.picked - 1)} e #${phase.picked}, e depois disse que a onda nova é melhor que #${phase.picked - 1}.`;
    return { title: `SUAS RESPOSTAS DIZEM ${said}, NÃO ${picked}.`, body, move, back };
  }
  const body =
    phase.reason === "below"
      ? `You picked between #${phase.picked - 1} and #${phase.picked}, then said #${phase.picked} is better than the new wave.`
      : `You picked between #${Math.max(1, phase.picked - 1)} and #${phase.picked}, then said the new wave is better than #${phase.picked - 1}.`;
  return { title: `YOUR ANSWERS SAY ${said}, NOT ${picked}.`, body, move, back };
}

export function confirmPlaceLabel(place: number, locale: Locale): string {
  return locale === "pt" ? `Confirmar o ${placeOrdinal(place, "pt")} lugar` : `Confirm ${placeOrdinal(place, "en")} place`;
}

export const SHOWCASE_SURFER = "Nereu Valcora";

export const JUDGING_RULE_EN =
  "Before the placement is confirmed, the judge compares the new wave in pairs against the wave immediately above and, separately, against the wave immediately below the chosen position, watching both waves of each pair in full before answering which is better, and watching the new wave again in full on the second pair, and confirms once the answers match the position. If an answer points above or below the chosen position, the judge moves the wave and continues comparing with the new neighbor until the answers match, with no round cap, reusing any neighbor comparison already answered. When the judge's own list for that week is still empty, the judge watches the first wave in full once and places it as #1. The first visit is one practice wave that does not count. Every 3 placements in the season earn 1 submission credit, banked across the season. The conflict-of-interest notice is shown once, at the end of signup. Inside Report this wave, I know this surfer / conflict of interest skips that wave for that judge with no penalty. The back cover shows gsr.surf.";

export const JUDGING_RULE_PT =
  "Antes de confirmar o lugar, o juiz compara a onda nova, em pares, com a onda imediatamente acima e, em separado, com a onda imediatamente abaixo da posição escolhida — assistindo às duas ondas de cada par inteiras antes de responder qual é melhor, e assistindo a onda nova de novo, inteira, no segundo par — e confirma quando as respostas batem com a posição. Se uma resposta aponta para cima ou para baixo, o juiz move a onda e segue comparando com a nova vizinha até as respostas baterem, sem limite de rodadas, reaproveitando a comparação de uma vizinha já respondida. Quando a lista pessoal daquela semana ainda está vazia, o juiz assiste à primeira onda inteira uma vez e a coloca como nº 1. A primeira visita é uma onda de treino que não conta. Cada 3 colocações na temporada valem 1 crédito de envio, acumulado na temporada. O aviso de conflito de interesse aparece uma vez no fim do cadastro. Em Denunciar esta onda, \"Conheço esse surfista / conflito de interesse\" pula essa onda para esse juiz, sem punição. A contracapa mostra gsr.surf.";

export const TIES_NOTICE_EN =
  "The platform hides your own waves and the modality and division you enter this season. It does not know family, sponsorship, or employment ties. Declare any tie before you judge. On a judging screen, Report this wave includes “I know this surfer / conflict of interest”, which skips that wave for you with no penalty.";

export const TIES_NOTICE_PT =
  "A plataforma esconde as suas ondas e a modalidade e divisão em que você se inscreve nesta temporada. Ela não conhece vínculos de parentesco, patrocínio ou emprego. Declare qualquer vínculo antes de julgar. Na tela de julgamento, Denunciar esta onda inclui “Conheço esse surfista / conflito de interesse”, que pula essa onda para você, sem punição.";

export const PUBLIC_LOG_CARD_EN = "Every judgment sealed, stamped, and open to inspection.";
export const PUBLIC_LOG_CARD_PT = "Cada julgamento selado, datado e aberto à consulta.";

export const CREDIT_MODAL_EN = {
  title: "ENTRY EARNED.",
  body: "You can submit one wave anytime this season. Ranking drops Monday 12:00 (UTC).",
  primary: "Submit my wave",
  secondary: "Keep judging",
} as const;

export const CREDIT_MODAL_PT = {
  title: "ENVIO GANHO.",
  body: "Você pode enviar uma onda a qualquer momento nesta temporada. O ranking sai na segunda às 12:00 (UTC).",
  primary: "Enviar minha onda",
  secondary: "Continuar julgando",
} as const;

export const EMPTY_QUEUE_EN = {
  title: "NOTHING TO JUDGE RIGHT NOW.",
  body: "New waves arrive all week; most come in before Friday 23:59 (UTC). Meanwhile, send yours.",
  primary: "Submit your wave",
  rankings: "See the season rankings →",
} as const;

export const EMPTY_QUEUE_PT = {
  title: "NADA PARA JULGAR AGORA.",
  body: "Ondas novas chegam a semana toda; a maior parte entra antes de sexta 23:59 (UTC). Enquanto isso, envie a sua.",
  primary: "Enviar sua onda",
  rankings: "Ver os rankings da temporada →",
} as const;

export const PRACTICE_FEEDBACK_EN = {
  placed: "YOU PUT IT 2ND.",
  reference: "The reference place is 2nd too.",
  rest: "That's all judging is: placing each new wave in your own list. No scores. Every Monday, all the lists together make the ranking.",
  start: "Start judging for real",
} as const;

export const PRACTICE_FEEDBACK_PT = {
  placed: "VOCÊ COLOCOU EM 2º.",
  reference: "O lugar de referência também é o 2º.",
  rest: "Julgar é só isso: colocar cada onda nova na sua própria lista. Sem notas. Toda segunda, todas as listas juntas fazem o ranking.",
  start: "Começar a julgar de verdade",
} as const;

export function practiceFeedback(place: number, locale: Locale): { title: string; reference: string; rest: string; start: string } {
  if (place === 2) {
    const copy = locale === "pt" ? PRACTICE_FEEDBACK_PT : PRACTICE_FEEDBACK_EN;
    return { title: copy.placed, reference: copy.reference, rest: copy.rest, start: copy.start };
  }
  const ordinal = placeOrdinal(place, locale);
  if (locale === "pt") {
    return {
      title: `VOCÊ COLOCOU EM ${ordinal.toUpperCase()}.`,
      reference: "O lugar de referência é o 2º.",
      rest: PRACTICE_FEEDBACK_PT.rest,
      start: PRACTICE_FEEDBACK_PT.start,
    };
  }
  return {
    title: `YOU PUT IT ${ordinal.toUpperCase()}.`,
    reference: "The reference place is 2nd.",
    rest: PRACTICE_FEEDBACK_EN.rest,
    start: PRACTICE_FEEDBACK_EN.start,
  };
}

export const SUBMIT_UNLOCK_EN = "To be judged, you judge: place 3 waves to unlock your entry.";
export const SUBMIT_UNLOCK_PT = "Para ser julgado, você julga: coloque 3 ondas para liberar o seu envio.";

export function intentSuffix(requested: string): string {
  const query = requested.split("?")[1] ?? "";
  return new URLSearchParams(query).get("intent") === "submit" ? "?intent=submit" : "";
}
