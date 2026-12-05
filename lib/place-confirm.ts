import { WEEKLY_PLACEMENTS as WEEKLY_DUTY } from "@/lib/constitution";
import type { Locale } from "@/lib/locale-path";
import { WATCH_FLOOR_MS } from "@/lib/watch-floor";

/**
 * What the "Confirm this place" form shows and does.
 * The server floor is `WATCH_FLOOR_MS` (lib/watch-floor.ts) since the latest clip serve.
 * The browser counts the new wave's real playback (lib/play-time.ts), never the time
 * since page mount or a "canplay" event. If the server still refuses, it returns the
 * remaining ms and the button goes back to "Watch X more s" / "Assista mais X s".
 */

export type PlaceErrorCode = "watch" | "week" | "notSaved" | "network" | "timeout" | "left";

export type PlaceState =
  | { status: "idle" }
  | { status: "sealed"; href: string }
  | { status: "signin"; href: string }
  | { status: "error"; code: PlaceErrorCode; remainingMs?: number };

export const PLACE_IDLE: PlaceState = { status: "idle" };

/** After a saved placement. /pt stays on /pt so the visit keeps its language. */
export function placedHref(locale: Locale, place: number): string {
  const base = locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
  return Number.isInteger(place) && place > 0 ? `${base}?sealed=1&place=${place}` : `${base}?sealed=1`;
}

/** Map a placeOnStack outcome to what the client shows. */
export function placeOutcomeState(
  outcome: "sealed" | "rejected" | "closed" | "early",
  locale: Locale,
  place: number,
  remainingMs = WATCH_FLOOR_MS,
): PlaceState {
  if (outcome === "sealed") return { status: "sealed", href: placedHref(locale, place) };
  if (outcome === "early") return { status: "error", code: "watch", remainingMs };
  if (outcome === "closed") return { status: "error", code: "week" };
  return { status: "error", code: "notSaved" };
}

const COPY = {
  en: {
    watch: "Watch the clip for 10 seconds, then confirm this place.",
    week: "Judging for that week closed on Sunday at 23:59 UTC−03.",
    notSaved: "That place was not saved. Try again.",
    left: "This wave is no longer in judging, so nothing was saved.",
    leftOpening: "Opening your next wave…",
    network: "The connection dropped. We could not confirm that the place was saved.",
    timeout: "We could not confirm that the place was saved.",
    retry: "Try again",
    stillSaving: "Still saving…",
    retryHint: "Use Try again to check whether it was saved.",
    countdown: (seconds: number) => `Watch ${seconds} more s`,
    floorReason: "You must watch at least 10 s before confirming.",
    keepNewOnScreen: "The count only moves while the new wave is playing on screen. Keep it playing.",
    playNew: "Play the new wave first.",
    playNeighbors: "Play the wave above and the wave below first.",
    playAbove: "Play the wave above first.",
    playBelow: "Play the wave below first.",
    saving: "Saving…",
    saved: "Saved. Opening the next screen…",
  },
  pt: {
    watch: "Assista o clipe por 10 segundos e depois confirme este lugar.",
    week: "O julgamento daquela semana fechou no domingo às 23:59 UTC−03.",
    notSaved: "Esse lugar não foi salvo. Tente de novo.",
    left: "Esta onda saiu do julgamento, então nada foi salvo.",
    leftOpening: "Abrindo a sua próxima onda…",
    network: "A conexão caiu. Não confirmamos o salvamento do lugar.",
    timeout: "Não confirmamos o salvamento.",
    retry: "Tentar de novo",
    stillSaving: "Ainda salvando…",
    retryHint: "Use Tentar de novo para ver se foi salvo.",
    countdown: (seconds: number) => `Assista mais ${seconds} s`,
    floorReason: "Você precisa assistir pelo menos 10 s antes de confirmar.",
    keepNewOnScreen: "A contagem só anda enquanto a onda nova está tocando na tela. Deixe-a tocando.",
    playNew: "Dê play na onda nova primeiro.",
    playNeighbors: "Dê play na onda de cima e na onda de baixo primeiro.",
    playAbove: "Dê play na onda de cima primeiro.",
    playBelow: "Dê play na onda de baixo primeiro.",
    saving: "Salvando…",
    saved: "Salvo. Abrindo a próxima tela…",
  },
} as const;

export function placeErrorMessage(code: PlaceErrorCode, locale: Locale): string {
  return COPY[locale][code];
}

/** "Try again" label for the button under an unconfirmed save. */
export function retryLabel(locale: Locale): string {
  return COPY[locale].retry;
}

/** The save did not answer for this long: say it is still going. */
export const SAVE_STILL_MS = 8_000;
/** The save did not answer for this long: stop waiting and offer a retry. */
export const SAVE_TIMEOUT_MS = 20_000;

/** The error codes whose save may have been recorded anyway. Their retry reloads state first. */
export function saveUnconfirmed(state: PlaceState): boolean {
  return state.status === "error" && (state.code === "timeout" || state.code === "network");
}

/** How long the "wave left judging" message stays before the screen loads the refreshed desk. */
export const LEFT_JUDGING_MS = 2_500;

/** The desk to open when the wave left judging. /pt stays on /pt. */
export function deskHref(locale: Locale): string {
  return locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
}

/**
 * Where "Try again" goes. A full page load that first asks the server what it recorded:
 * a seal that was recorded shows the saved screen, an open ballot shows the list again.
 */
export function recheckHref(locale: Locale, ballotId: string, place: number): string {
  const base = locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
  return `${base}?recheck=${encodeURIComponent(ballotId)}&place=${place}`;
}

/**
 * The save's own clock. It starts when the judge presses Confirm and belongs to nothing else:
 * not the server action's promise, not a render inside the action's transition (React holds
 * every update of that transition until the action finishes, so a state set from the promise
 * never shows while the response is held). The caller keeps the stage in plain local state, set
 * from these timers, and calls the returned function when the save ends.
 */
export type SaveStage = "idle" | "still" | "timeout";

export function startSaveWatch(
  onStage: (stage: SaveStage) => void,
  stillMs = SAVE_STILL_MS,
  timeoutMs = SAVE_TIMEOUT_MS,
): () => void {
  onStage("idle");
  const still = setTimeout(() => onStage("still"), stillMs);
  const timeout = setTimeout(() => onStage("timeout"), timeoutMs);
  return () => {
    clearTimeout(still);
    clearTimeout(timeout);
    onStage("idle");
  };
}

/** How long the in-app move to the saved screen may take before a full page load takes over. */
export const SOFT_LEAVE_FALLBACK_MS = 8_000;

/**
 * After a seal: open the saved screen with an in-app navigation (only the page is rendered;
 * no new document, no new header/layout render, no re-hydration). If it has not landed after
 * `fallbackMs` (this board is still mounted), load the page the old way. The returned cleanup
 * runs when the saved screen replaces this board, which cancels the fallback.
 */
export function leaveAfterSeal(
  href: string,
  soft: (href: string) => void,
  hard: (href: string) => void,
  fallbackMs = SOFT_LEAVE_FALLBACK_MS,
): () => void {
  let left = false;
  const timer = setTimeout(() => {
    left = true;
    hard(href);
  }, fallbackMs);
  try {
    soft(href);
  } catch {
    clearTimeout(timer);
    if (!left) hard(href);
    return () => undefined;
  }
  return () => clearTimeout(timer);
}

const JUDGE_DESK_PATHS = new Set(["/judge", "/judge/ballot", "/pt/judge", "/pt/judge/ballot"]);

/**
 * Paths back to the judging desk or the next ballot, after the saved screen was
 * reached by in-app navigation. `/judge/ballot?sealed=1` is the saved screen itself.
 */
export function needsFreshJudgeLoad(href: string, origin = "https://gsr.surf"): boolean {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return false;
  }
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (!JUDGE_DESK_PATHS.has(path)) return false;
  return url.searchParams.get("sealed") !== "1";
}

/**
 * After a soft `router.replace` to the saved screen, the Next client cache still
 * holds the RSC payload for `/judge/ballot` (and `/pt/judge/ballot`) from before
 * the seal: the same already-sealed ballot, shown as "0 of 3". A <Link> or
 * `router.push` to that URL reuses the cache and the next Confirm fails. A full
 * document load fetches a fresh open ballot.
 */
export function leaveSavedForNextWave(href: string, hard: (href: string) => void): void {
  hard(href);
}

/** Whole seconds still to watch. 0 when the floor has passed. */
export function secondsLeft(startedAt: number | null, now: number, floorMs = WATCH_FLOOR_MS): number {
  if (startedAt == null) return Math.ceil(floorMs / 1000);
  const left = startedAt + floorMs - now;
  return left <= 0 ? 0 : Math.ceil(left / 1000);
}

/**
 * A start time that still has `remainingMs` to run at `now`.
 * Used when the server refuses so the button goes back to "Watch X more s".
 */
export function floorFromRemaining(remainingMs: number, now: number, floorMs = WATCH_FLOOR_MS): number {
  return now + Math.max(0, remainingMs) - floorMs;
}

/**
 * The later of the client clip-ready time and a server re-arm.
 * A missing clip-ready time keeps the full countdown (startedAt is null).
 */
export function alignedFloorFrom(clipReadyAt: number | null, serverFloorFrom: number | null): number | null {
  if (clipReadyAt == null) return serverFloorFrom;
  if (serverFloorFrom == null) return clipReadyAt;
  return Math.max(clipReadyAt, serverFloorFrom);
}

/**
 * Whole seconds the button still counts down. Two things must both pass:
 * the new wave's real playback (lib/play-time.ts) reaches the floor, and no
 * wall-clock floor is still running (a neighbor that only just started, or the
 * remaining time the server returned after a refusal). Page load time is not
 * one of them.
 */
export function watchSecondsLeft(
  input: { playedMs: number; wallFloorFrom: number | null; now: number },
  floorMs = WATCH_FLOOR_MS,
): number {
  const played = Math.max(0, Math.min(floorMs, input.playedMs));
  const playLeft = Math.ceil((floorMs - played) / 1000);
  const wallLeft = input.wallFloorFrom == null ? 0 : secondsLeft(input.wallFloorFrom, input.now, floorMs);
  return Math.max(playLeft, wallLeft);
}

export type ConfirmGate = { disabled: boolean; label: string; reason: string | null };

/**
 * Label and reason for the confirm button. A disabled button always carries its reason in text.
 * Order: saving, clips not played yet, then the 10 s countdown.
 */
export function confirmGate(
  input: {
    pending: boolean;
    navigating: boolean;
    watchedNew: boolean;
    needAbove: boolean;
    needBelow: boolean;
    watchedAbove: boolean;
    watchedBelow: boolean;
    secondsLeft: number;
    confirmLabel: string;
    /** False while the count is waiting because the new wave is not playing on screen. Default true. */
    newWaveCounting?: boolean;
    /** The save has been going for SAVE_STILL_MS without an answer. Default false. */
    stillSaving?: boolean;
    /** The last save never answered or the connection dropped; a retry reloads state first. Default false. */
    unconfirmed?: boolean;
    /** The server said the wave left judging. Nothing can be confirmed; the screen is moving on. Default false. */
    gone?: boolean;
  },
  locale: Locale,
): ConfirmGate {
  const t = COPY[locale];
  if (input.gone) return { disabled: true, label: input.confirmLabel, reason: t.leftOpening };
  if (input.navigating) return { disabled: true, label: t.saving, reason: t.saved };
  if (input.pending) return { disabled: true, label: t.saving, reason: input.stillSaving ? t.stillSaving : t.saving };
  // A second save would queue behind the one that never answered. The retry button reloads state instead.
  if (input.unconfirmed) return { disabled: true, label: input.confirmLabel, reason: t.retryHint };
  if (!input.watchedNew) return { disabled: true, label: input.confirmLabel, reason: t.playNew };
  const missAbove = input.needAbove && !input.watchedAbove;
  const missBelow = input.needBelow && !input.watchedBelow;
  if (missAbove && missBelow) return { disabled: true, label: input.confirmLabel, reason: t.playNeighbors };
  if (missAbove) return { disabled: true, label: input.confirmLabel, reason: t.playAbove };
  if (missBelow) return { disabled: true, label: input.confirmLabel, reason: t.playBelow };
  if (input.secondsLeft > 0) {
    const reason = input.newWaveCounting === false ? t.keepNewOnScreen : t.floorReason;
    return { disabled: true, label: t.countdown(input.secondsLeft), reason };
  }
  return { disabled: false, label: input.confirmLabel, reason: null };
}

/**
 * The placement that reached 3 of 3 this week. The saved screen turns into the
 * completion screen once, instead of moving on as if nothing happened.
 */
export function dutyJustCompleted(input: { sealedThisWeek: number; remaining: number; waived: boolean; hasWave: boolean }): boolean {
  if (input.waived) return false;
  if (input.sealedThisWeek !== WEEKLY_DUTY) return false;
  return input.hasWave ? input.remaining <= 0 : true;
}

export const COMPLETION_COPY = {
  en: {
    waveTitle: "Your wave is in",
    waveBody: "You placed 3 of 3. Your wave is eligible for Monday. Places are published every Monday at 12:00 UTC−03.",
    judgeTitle: "3 of 3 placed",
    judgeBody: "You placed 3 waves this week. Send a wave of your own to compete. Places are published every Monday at 12:00 UTC−03.",
    keepJudging: "Keep judging (optional)",
    myWaves: "See my waves",
    submit: "Submit my wave",
    done: "Done for this week",
  },
  pt: {
    waveTitle: "Sua onda entrou",
    waveBody: "Você colocou 3 de 3. Sua onda está elegível para a segunda. Os lugares saem toda segunda às 12:00 (UTC−03).",
    judgeTitle: "3 de 3 colocadas",
    judgeBody: "Você colocou 3 ondas nesta semana. Envie uma onda sua para competir. Os lugares saem toda segunda às 12:00 (UTC−03).",
    keepJudging: "Continuar julgando (opcional)",
    myWaves: "Ver minhas ondas",
    submit: "Enviar minha onda",
    done: "Pronto nesta semana",
  },
} as const;

export const BALLOT_ERROR_COPY = {
  en: {
    title: "This screen did not load",
    body: "Nothing you already saved was lost. Try again in a few seconds.",
    retry: "Try again",
    home: "Back to judging",
  },
  pt: {
    title: "Esta tela não carregou",
    body: "Nada do que você já salvou se perdeu. Tente de novo em alguns segundos.",
    retry: "Tentar de novo",
    home: "Voltar ao julgamento",
  },
} as const;
