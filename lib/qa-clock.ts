/**
 * Preview and local clock for QA. Production refuses the override.
 * Age checks use this through `saoPauloToday`. Token expiry checks that call `appNow` do too.
 */
export function harnessAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV !== "production";
}

export function assertQaHarness(env: NodeJS.ProcessEnv = process.env): void {
  if (!harnessAllowed(env)) {
    throw new Error("The QA harness is refused in production.");
  }
}

/** Wall clock, or GSR_TEST_NOW outside production. A set value in production throws. */
export function appNow(env: NodeJS.ProcessEnv = process.env, fallback = new Date()): Date {
  const raw = env.GSR_TEST_NOW?.trim() ?? "";
  if (!harnessAllowed(env)) {
    if (raw) throw new Error("GSR_TEST_NOW is refused in production.");
    return fallback;
  }
  if (!raw) return fallback;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new Error("GSR_TEST_NOW must be an ISO timestamp.");
  return date;
}
