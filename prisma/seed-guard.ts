/**
 * Seeds, demo cleanup, and database reset must not touch production.
 *
 * A run is allowed only when NODE_ENV and VERCEL_ENV are not production
 * (compared without surrounding spaces, in any case) and the database host is
 * exactly local, or the host is listed in GSR_SEED_ALLOWED_HOSTS.
 * Local means localhost, 127.0.0.1, ::1, or a unix socket. A missing VERCEL_ENV
 * is allowed only for a local host. A host or database name that merely
 * contains "local" or "staging" is not enough, and neither is a user or password.
 * The refusal text never includes the database URL or its credentials.
 * There is no bypass. A future production cleanup needs its own change.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export type SeedEnv = {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
  GSR_SEED_ALLOWED_HOSTS?: string;
};

function normalized(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** The host the guard compares. A unix socket is reported as "unix-socket". */
export function databaseHost(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  let host = "";
  try {
    host = decodeURIComponent(parsed.hostname).trim().toLowerCase();
  } catch {
    return null;
  }
  const socket = parsed.searchParams.get("host")?.trim() ?? "";
  if ((host === "" || host.startsWith("/")) && socket.startsWith("/")) return "unix-socket";
  if (host.startsWith("/")) return "unix-socket";
  return host || null;
}

export function isExplicitLocalHost(host: string): boolean {
  if (host === "unix-socket") return true;
  const bare = host.replace(/^\[|\]$/g, "");
  return LOCAL_HOSTS.has(host) || LOCAL_HOSTS.has(bare);
}

function allowedHosts(env: SeedEnv): Set<string> {
  return new Set(
    (env.GSR_SEED_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0),
  );
}

const REFUSAL = {
  node: "Refusing to seed: NODE_ENV is production.",
  vercel: "Refusing to seed: VERCEL_ENV is production.",
  missingVercel: "Refusing to seed: VERCEL_ENV is missing and the database host is not local.",
  host: "Refusing to seed: the database host is not local and is not listed in GSR_SEED_ALLOWED_HOSTS.",
} as const;

/** The refusal sentence, or null when this environment may seed or clean. */
export function seedRefusal(env: SeedEnv = process.env): string | null {
  if (normalized(env.NODE_ENV) === "production") return REFUSAL.node;
  if (normalized(env.VERCEL_ENV) === "production") return REFUSAL.vercel;
  const host = databaseHost(env.DATABASE_URL?.trim() ?? "");
  if (!host || !isExplicitLocalHost(host)) {
    if (normalized(env.VERCEL_ENV) === "") return REFUSAL.missingVercel;
    if (host && allowedHosts(env).has(host)) return null;
    return REFUSAL.host;
  }
  return null;
}

export function assertSeedAllowed(env: SeedEnv = process.env): void {
  const reason = seedRefusal(env);
  if (reason) throw new Error(reason);
}
