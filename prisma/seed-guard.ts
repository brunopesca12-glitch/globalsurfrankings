/**
 * Seeds, demo cleanup, and database reset must not touch production.
 *
 * A run is allowed only when NODE_ENV and VERCEL_ENV are not production
 * (compared without surrounding spaces, in any case) and the database host is
 * exactly local, or the host is listed in GSR_SEED_ALLOWED_HOSTS.
 * Local means localhost, 127.0.0.1, or ::1. A unix socket is accepted only when
 * the URL host itself is a filesystem path. A host query parameter is refused
 * even when its value is a socket path. A missing VERCEL_ENV is allowed only
 * for a local host. A remote host on GSR_SEED_ALLOWED_HOSTS also needs
 * VERCEL_ENV set to something other than production. The list is hostnames
 * only: no port and no wildcard. A host or database name that merely
 * contains "local" or "staging" is not enough, and neither is a user or password.
 * A query parameter that changes where the client connects (host, hostaddr, or
 * service), including a different case, percent-encoding, or a repeated key,
 * is refused. sslrootcert and passfile are not. The refusal text never
 * includes the database URL, the host, or credentials.
 * There is no bypass. A future production cleanup needs its own change.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const DESTINATION_PARAMS = new Set(["host", "hostaddr", "service"]);

export type SeedEnv = {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
  GSR_SEED_ALLOWED_HOSTS?: string;
};

function normalized(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function fullyDecoded(raw: string): string {
  let value = raw.replace(/\+/g, " ").trim();
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(value);
      if (next === value) break;
      value = next;
    } catch {
      break;
    }
  }
  return value.trim().toLowerCase();
}

/** True when a query key would send the client somewhere other than the URL host. */
export function queryChangesDestination(raw: string): boolean {
  const seen = new Set<string>();
  const remember = (key: string) => {
    const decoded = fullyDecoded(key);
    if (DESTINATION_PARAMS.has(decoded)) seen.add(decoded);
  };
  try {
    const parsed = new URL(raw);
    for (const key of parsed.searchParams.keys()) remember(key);
  } catch {
    return false;
  }
  const query = raw.split("#")[0]?.split("?")[1] ?? "";
  for (const part of query.split("&")) {
    if (!part) continue;
    remember(part.split("=")[0] ?? "");
  }
  return seen.size > 0;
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
  node: "Refusing to run: NODE_ENV is production.",
  vercel: "Refusing to run: VERCEL_ENV is production.",
  missingVercel: "Refusing to run: VERCEL_ENV is missing and the database host is not local.",
  host: "Refusing to run: the database host is not local and is not listed in GSR_SEED_ALLOWED_HOSTS.",
  query: "Refusing to run: the database URL uses a query parameter that changes where it connects.",
} as const;

/** The refusal sentence, or null when this environment may seed or clean. */
export function seedRefusal(env: SeedEnv = process.env): string | null {
  if (normalized(env.NODE_ENV) === "production") return REFUSAL.node;
  if (normalized(env.VERCEL_ENV) === "production") return REFUSAL.vercel;
  const url = env.DATABASE_URL?.trim() ?? "";
  if (url && queryChangesDestination(url)) return REFUSAL.query;
  const host = databaseHost(url);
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
