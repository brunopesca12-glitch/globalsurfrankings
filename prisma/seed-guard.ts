/**
 * Demo and roster seeds must not touch production.
 *
 * A run is refused when NODE_ENV is production, when VERCEL_ENV is production,
 * or when DATABASE_URL is missing or not explicitly local or staging.
 * Local means the host is localhost, 127.0.0.1, or ::1. Staging or local on a
 * remote host means the host or the database name has `local` or `staging` as
 * its own word. A password that happens to contain those letters does not count.
 * Vercel sets NODE_ENV to production on preview as well, so a preview deploy
 * cannot seed; run a staging seed from a shell whose NODE_ENV is not production.
 */

const MARKS = new Set(["local", "staging"]);

function marked(value: string): boolean {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((token) => MARKS.has(token));
}

export function databaseIsExplicitlyNonProduction(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  return marked(host) || marked(name);
}

export type SeedEnv = {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
};

/** The refusal sentence, or null when this environment may seed. */
export function seedRefusal(env: SeedEnv = process.env): string | null {
  if (env.NODE_ENV === "production") return "Refusing to seed: NODE_ENV is production.";
  if (env.VERCEL_ENV === "production") return "Refusing to seed: VERCEL_ENV is production.";
  const url = env.DATABASE_URL?.trim() ?? "";
  if (!url || !databaseIsExplicitlyNonProduction(url)) {
    return "Refusing to seed: DATABASE_URL is not explicitly marked as local or staging.";
  }
  return null;
}

export function assertSeedAllowed(env: SeedEnv = process.env): void {
  const reason = seedRefusal(env);
  if (reason) throw new Error(reason);
}
