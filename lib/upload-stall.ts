import type { Locale } from "@/lib/locale-path";

/** Abort and show a retry if the upload reports no new progress for this long. */
export const UPLOAD_STALL_MS = 20_000;

export type UploadFailureKind = "stall" | "network" | "timeout" | "generic";

export type UploadStallWatch = {
  /** Restart the stall timer. Call when the client reports any progress. */
  recordProgress: () => void;
  /** Cancel the timer. Call when the upload finishes, fails, or is replaced. */
  stop: () => void;
};

/**
 * Starts a 20s timer immediately (so a hang at 0% before the first
 * `onUploadProgress` is caught). Each `recordProgress()` restarts it.
 * `onStall` runs at most once. `stop()` prevents it.
 */
export function watchUploadStall(options: {
  onStall: () => void;
  stallMs?: number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}): UploadStallWatch {
  const stallMs = options.stallMs ?? UPLOAD_STALL_MS;
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  function arm() {
    if (stopped) return;
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      if (stopped) return;
      stopped = true;
      options.onStall();
    }, stallMs);
  }

  arm();

  return {
    recordProgress() {
      arm();
    },
    stop() {
      stopped = true;
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
    },
  };
}

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error && typeof error.name === "string") {
    return error.name;
  }
  return "";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

export function isAbortError(error: unknown): boolean {
  const name = errorName(error);
  if (name === "AbortError") return true;
  if (typeof DOMException !== "undefined" && error instanceof DOMException && error.name === "AbortError") {
    return true;
  }
  const message = errorMessage(error).toLowerCase();
  return (
    message.includes("the operation was aborted") ||
    message.includes("the user aborted a request") ||
    message.includes("aborterror")
  );
}

export function classifyUploadFailure(error: unknown): UploadFailureKind {
  if (isAbortError(error)) return "generic";
  const name = errorName(error).toLowerCase();
  const message = errorMessage(error).toLowerCase();
  if (name === "timeouterror" || message.includes("timed out") || /\btimeouts?\b/.test(message)) {
    return "timeout";
  }
  if (
    name === "networkerror" ||
    /failed to fetch|networkerror|network request failed|err_internet|err_network|load failed|failed to load|internet disconnected|offline|connection (reset|refused)/i.test(
      message,
    )
  ) {
    return "network";
  }
  if (name === "typeerror" && /fetch|network|load failed/i.test(message)) return "network";
  return "generic";
}

export function uploadFailureMessage(kind: UploadFailureKind, locale: Locale): string {
  if (locale === "pt") {
    if (kind === "stall") return "O envio parou sem progresso. Verifique a conexão e tente de novo.";
    if (kind === "network") return "A conexão caiu antes do envio terminar. Tente de novo.";
    if (kind === "timeout") return "O envio estourou o tempo. Tente de novo.";
    return "O envio não terminou. Tente o arquivo de novo.";
  }
  if (kind === "stall") return "The upload stopped making progress. Check your connection and try again.";
  if (kind === "network") return "The connection dropped before the upload finished. Try again.";
  if (kind === "timeout") return "The upload timed out. Try again.";
  return "The upload did not finish. Try the file again.";
}

export function uploadRetryLabel(locale: Locale): string {
  return locale === "pt" ? "Tentar de novo" : "Try again";
}
