/** Hyphen, not an em dash: HTTP header values must be bytes, and U+2014 crashes the challenge. */
const REALM = 'Basic realm="GSR - private preview", charset="UTF-8"';

export type GateDecision = "off" | "allow" | "deny";

function safeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  const length = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

function decodeBasicToken(token: string): string | null {
  try {
    const bytes = Uint8Array.from(atob(token), (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Gate is off when the password env var is missing or empty, except on a Vercel deployment
 * (VERCEL_ENV preview or production): there a missing password fails CLOSED (every request is denied)
 * unless SITE_GATE_OPEN=1 says the site is meant to be public (Plano v2 item 13, Bruno t623u via Kai 18:48).
 * User defaults to `gsr`.
 */
export function decideSiteGate(input: {
  password: string | undefined;
  user: string | undefined;
  authorization: string | null;
  deployment?: string | undefined;
  open?: string | undefined;
}): GateDecision {
  const password = input.password ?? "";
  if (password.length === 0) {
    const onVercel = input.deployment === "preview" || input.deployment === "production";
    return onVercel && input.open !== "1" ? "deny" : "off";
  }

  const expectedUser = input.user && input.user.length > 0 ? input.user : "gsr";
  const header = input.authorization ?? "";
  if (!header.startsWith("Basic ")) return "deny";

  const decoded = decodeBasicToken(header.slice("Basic ".length).trim());
  if (!decoded) return "deny";
  const separator = decoded.indexOf(":");
  if (separator < 0) return "deny";

  const name = decoded.slice(0, separator);
  const pass = decoded.slice(separator + 1);
  if (safeEqual(name, expectedUser) && safeEqual(pass, password)) return "allow";
  return "deny";
}

/** Sent on every response while the visitor gate is on, including the 401. */
export const GATE_ROBOTS = "noindex, nofollow";

export function siteGateConfigured(env: { [key: string]: string | undefined } = process.env): boolean {
  return (env.SITE_GATE_PASSWORD ?? "").length > 0;
}

/**
 * The matcher runs this middleware on every path. The gate is the default.
 * Two callers cannot send the visitor password, and only these may skip:
 *
 * - Four cron routes, the desk hash backfill, and the envelope re-render, and only when the raw path is
 *   exactly that route. A `.` or `..` segment, a double slash, or `%2e` / `%2f`
 *   / `%5c` (any case) stays on the gate, because Next normalizes those into
 *   `nextUrl.pathname` and then the router misses them and renders the app 404.
 *   The request must also send `Authorization: Bearer <CRON_SECRET>`. A missing
 *   secret fails closed. Each of those routes checks the same secret again.
 * - `/api/video-upload` with `x-vercel-signature` — the Blob callback does not
 *   carry the visitor password. The upload route verifies the signature.
 */
const CRON_PATHS = new Set([
  "/api/cron/monday-verdict",
  "/api/cron/purge-footage",
  "/api/cron/compliance",
  "/api/cron/purge-judge-access",
  "/api/admin/backfill-hashes",
  "/api/admin/re-envelope",
]);

/** Path from a request URL without the WHATWG parser, which deletes `.` and `..`. */
export function pathFromUrlString(url: string): string {
  const withoutHash = url.split("#")[0] ?? url;
  const withoutQuery = withoutHash.split("?")[0] ?? withoutHash;
  const scheme = withoutQuery.indexOf("://");
  const afterScheme = scheme === -1 ? withoutQuery : withoutQuery.slice(scheme + 3);
  const slash = afterScheme.indexOf("/");
  return slash === -1 ? "/" : afterScheme.slice(slash);
}

/** Constant-time bearer check. An empty secret never matches. No `node:crypto` (edge). */
export function cronBearerMatches(authorization: string | null, secret: string | undefined): boolean {
  const key = secret?.trim() ?? "";
  if (key.length === 0) return false;
  return safeEqual((authorization ?? "").trim(), `Bearer ${key}`);
}

function pathIsDirty(path: string): boolean {
  let current = path;
  for (let i = 0; i < 3; i++) {
    if (current.includes("//") || current.includes("\\")) return true;
    if (/%2e|%2f|%5c/i.test(current)) return true;
    if (current.split("/").some((segment) => segment === "." || segment === "..")) return true;
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (decoded === current) return false;
    current = decoded;
  }
  return true;
}

/** True only for a cron route or the desk hash backfill, written literally. */
export function literalCronPath(rawPath: string): boolean {
  const path = rawPath.split("?")[0]?.split("#")[0] ?? "";
  if (pathIsDirty(path)) return false;
  return CRON_PATHS.has(path);
}

export function skipsVisitorGate(
  pathname: string,
  blobSignature: string | null,
  authorization: string | null = null,
  rawPath: string = pathname,
  cronSecret: string | undefined = process.env.CRON_SECRET,
): boolean {
  if (rawPath !== pathname) return false;
  if (literalCronPath(pathname) && cronBearerMatches(authorization, cronSecret)) return true;
  return pathname === "/api/video-upload" && typeof blobSignature === "string" && blobSignature.length > 0;
}

export function stampGateRobots<T extends Response>(response: T, env: { [key: string]: string | undefined } = process.env): T {
  if (siteGateConfigured(env)) response.headers.set("X-Robots-Tag", GATE_ROBOTS);
  return response;
}

export function siteGateResponse(authorization: string | null): Response | null {
  const decision = decideSiteGate({
    password: process.env["SITE_GATE_PASSWORD"],
    user: process.env["SITE_GATE_USER"],
    authorization,
    deployment: process.env["VERCEL_ENV"],
    open: process.env["SITE_GATE_OPEN"],
  });
  if (decision !== "deny") return null;
  return new Response("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": REALM,
      "Cache-Control": "no-store",
      "X-Robots-Tag": GATE_ROBOTS,
    },
  });
}
