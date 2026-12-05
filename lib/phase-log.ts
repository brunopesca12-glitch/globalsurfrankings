/**
 * Server phase timings for one request, written as ONE `console.info` line:
 *   phase <label> <outcome> <phase>=<ms> … total=<ms>
 * No user data (no ids, emails, paths with ids). Timing only: it never changes what the
 * request does. Read in Vercel runtime logs next to the function duration; the gap between
 * `total` and the function duration is the render/streaming that runs after the action.
 */
export type PhaseLog = {
  /** Closes the time since the previous mark (or the start) under this phase name. */
  mark(phase: string): void;
  /** Sets the outcome word printed by `done` (default "ok"). */
  outcome(word: string): void;
  /** Prints the line once. Later calls do nothing. */
  done(outcome?: string): void;
};

export function phaseLog(label: string, now: () => number = Date.now, write: (line: string) => void = console.info): PhaseLog {
  const started = now();
  let last = started;
  let result = "ok";
  let printed = false;
  const phases: [string, number][] = [];
  return {
    mark(phase) {
      const at = now();
      phases.push([phase, at - last]);
      last = at;
    },
    outcome(word) {
      result = word;
    },
    done(outcome) {
      if (printed) return;
      printed = true;
      const parts = phases.map(([name, ms]) => `${name}=${ms}`);
      write(`phase ${label} ${outcome ?? result} ${parts.join(" ")}${parts.length ? " " : ""}total=${now() - started}`);
    },
  };
}

/** Next's redirect/notFound are thrown on purpose; they are not failures. */
export function thrownOutcome(error: unknown): string {
  const digest = typeof error === "object" && error && "digest" in error ? String((error as { digest?: unknown }).digest) : "";
  if (digest.startsWith("NEXT_REDIRECT")) return "redirect";
  if (digest.startsWith("NEXT_NOT_FOUND") || digest.startsWith("NEXT_HTTP_ERROR")) return "notfound";
  return "error";
}

/** Runs `work` with a phase log and prints it once, also when `work` redirects or throws. */
export async function timed<T>(label: string, work: (log: PhaseLog) => Promise<T>): Promise<T> {
  const log = phaseLog(label);
  try {
    return await work(log);
  } catch (error) {
    log.outcome(thrownOutcome(error));
    throw error;
  } finally {
    log.done();
  }
}
