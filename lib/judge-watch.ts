import { createHmac, timingSafeEqual } from "node:crypto";
import { WATCH_CLIP_CAP, WATCH_FLOOR_MS } from "@/lib/watch-floor";

export const WATCH_COOKIE_PREFIX = "gsr-w-";
/** Previous single cookie. Cleared with Max-Age 0 so a browser does not keep it. */
export const LEGACY_WATCH_COOKIE = "gsr-watch";
export { WATCH_CLIP_CAP, WATCH_FLOOR_MS, watchDwellMs } from "@/lib/watch-floor";

export type WatchCookie = { name: string; value: string };

export type WatchClip = { id: string; b: string; at: number };

/** Opaque id. The raw account, ballot, and entry ids stay out of the cookie name. */
export function opaqueId(secret: string, kind: "user" | "ballot" | "entry" | "clip", id: string): string {
  return createHmac("sha256", secret).update(`${kind}:${id}`).digest("base64url").slice(0, 16);
}

/** Every comparison requires both clips served. The first one is not exempt. */
export function watchRequired(): boolean {
  return true;
}

export function watchCookieName(secret: string, userId: string, ballotId: string, entryId: string): string {
  return `${WATCH_COOKIE_PREFIX}${opaqueId(secret, "clip", `${userId}\n${ballotId}\n${entryId}`)}`;
}

export function watchCookieOptions(env: NodeJS.ProcessEnv = process.env): {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  maxAge: number;
  secure: boolean;
} {
  const production = env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
  return { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 2, secure: production };
}

export function watchSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (secret) return secret;
  if (env.NODE_ENV === "production" || env.VERCEL_ENV === "production") return "";
  return "dev-judge-watch";
}

function signBody(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

/**
 * Signed body `at~seen`. `at` is the first serve and is the only time the 10 s floor reads.
 * `seen` is the latest serve and only orders eviction past the cap (least recently served goes
 * first). Both are inside the signature. A legacy body with `at` alone reads as seen = at.
 */
function signStamp(name: string, at: number, secret: string, seen: number = at): string {
  const body = `${at}~${seen}`;
  return `${body}.${signBody(`${name}:${body}`, secret)}`;
}

function readStampParts(
  name: string,
  value: string | undefined,
  secret: string,
  now: number,
): { at: number; seen: number } | null {
  if (!value || !secret) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const parts = body.split("~");
  if (parts.length > 2) return null;
  const at = Number(parts[0]);
  const seen = parts.length === 2 ? Number(parts[1]) : at;
  if (!Number.isFinite(at) || !Number.isFinite(seen) || parts[0] === "" || parts[1] === "") return null;
  const expected = signBody(`${name}:${body}`, secret);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  if (at + 2 * 60 * 60 * 1000 < now) return null;
  return { at, seen: Math.max(at, seen) };
}

function readStamp(name: string, value: string | undefined, secret: string, now: number): number | null {
  return readStampParts(name, value, secret, now)?.at ?? null;
}

export type WatchJar = {
  get(name: string): { value: string } | undefined;
  getAll(): WatchCookie[];
  set(name: string, value: string, options: ReturnType<typeof watchCookieOptions>): void;
};

export function clearLegacyWatch(jar: Pick<WatchJar, "set">): void {
  jar.set(LEGACY_WATCH_COOKIE, "", { ...watchCookieOptions(), maxAge: 0 });
}

/** The jar already holds the cap of clip cookies, so the next new one evicts. */
export function watchJarFull(jar: Pick<WatchJar, "getAll">): boolean {
  return jar.getAll().filter((cookie) => cookie.name.startsWith(WATCH_COOKIE_PREFIX)).length >= WATCH_CLIP_CAP;
}

/**
 * One cookie for this clip. Past the cap, the least recently served clip cookies are dropped.
 * Never dropped: this clip, and every clip in `keep` (the new waves of the judge's open ballots,
 * see openBallotWatchKeep). The clip's first-serve time is kept on a re-serve, so the 10 s floor
 * is unchanged; only the eviction order uses the latest serve.
 */
export function rememberWatch(
  jar: WatchJar,
  input: {
    userId: string;
    ballotId: string;
    entryId: string;
    secret: string;
    now?: number;
    keep?: readonly { ballotId: string; entryId: string }[];
  },
): void {
  clearLegacyWatch(jar);
  if (!input.secret) return;
  const now = input.now ?? Date.now();
  const name = watchCookieName(input.secret, input.userId, input.ballotId, input.entryId);
  const prior = readStamp(name, jar.get(name)?.value, input.secret, now);
  const at = prior ?? now;
  jar.set(name, signStamp(name, at, input.secret, now), watchCookieOptions());
  const kept = new Set([name, ...(input.keep ?? []).map((pair) => watchCookieName(input.secret, input.userId, pair.ballotId, pair.entryId))]);
  const ours = jar
    .getAll()
    .filter((cookie) => cookie.name.startsWith(WATCH_COOKIE_PREFIX))
    .map((cookie) => ({ name: cookie.name, stamp: readStampParts(cookie.name, cookie.value, input.secret, now) }));
  // Unreadable or expired cookies count toward the cap but prove nothing: drop them first.
  const options = { ...watchCookieOptions(), maxAge: 0 };
  let extra = ours.length - WATCH_CLIP_CAP;
  if (extra <= 0) return;
  const order = ours
    .filter((cookie) => !kept.has(cookie.name))
    .sort((left, right) => (left.stamp?.seen ?? -1) - (right.stamp?.seen ?? -1));
  for (const stale of order) {
    if (extra <= 0) break;
    jar.set(stale.name, "", options);
    extra -= 1;
  }
}

export function clipServedAt(
  cookies: readonly WatchCookie[],
  userId: string,
  ballotId: string,
  entryId: string,
  secret: string,
  now = Date.now(),
): number | null {
  if (!secret) return null;
  const name = watchCookieName(secret, userId, ballotId, entryId);
  const value = cookies.find((cookie) => cookie.name === name)?.value;
  return readStamp(name, value, secret, now);
}

/** Both clips served on this ballot, and the floor (default 10 s; the longest clip when known) since the later serve. */
export function comparisonWatchAllows(
  drawnEntryId: string,
  probeEntryId: string,
  ballotId: string,
  userId: string,
  cookies: readonly WatchCookie[],
  secret: string,
  now = Date.now(),
  floorMs: number = WATCH_FLOOR_MS,
): boolean {
  return setWatchAllows(
    [
      { ballotId, entryId: drawnEntryId },
      { ballotId, entryId: probeEntryId },
    ],
    cookies,
    userId,
    secret,
    now,
    floorMs,
  );
}

/**
 * Milliseconds still to wait for the floor. 0 when every clip was served
 * and the floor has passed. If a clip was not served, the full floor remains.
 * `floorMs` is the longest clip in the set (lib/clip-duration.ts); it defaults to 10 s.
 */
export function watchFloorRemainingMs(
  pairs: readonly { ballotId: string; entryId: string }[],
  cookies: readonly WatchCookie[],
  userId: string,
  secret: string,
  now = Date.now(),
  floorMs: number = WATCH_FLOOR_MS,
): number {
  if (!secret || pairs.length === 0) return floorMs;
  const times: number[] = [];
  for (const pair of pairs) {
    const at = clipServedAt(cookies, userId, pair.ballotId, pair.entryId, secret, now);
    if (at == null) return floorMs;
    times.push(at);
  }
  const elapsed = now - Math.max(...times);
  return elapsed >= floorMs ? 0 : floorMs - elapsed;
}

/** Every pair was served to this judge, and the floor has passed since the latest serve. */
export function setWatchAllows(
  pairs: readonly { ballotId: string; entryId: string }[],
  cookies: readonly WatchCookie[],
  userId: string,
  secret: string,
  now = Date.now(),
  floorMs: number = WATCH_FLOOR_MS,
): boolean {
  return watchFloorRemainingMs(pairs, cookies, userId, secret, now, floorMs) === 0;
}

export function entryIdFromWatchSrc(src: string): string | null {
  const match = /^\/judge\/media\/watch\/([A-Za-z0-9_-]+)$/.exec(src);
  return match?.[1] ?? null;
}

/**
 * The ballot id a ranking save looks up for this card.
 * A ballot card uses its own id. A peer uses the open ballot on the page.
 */
export function rankWatchBallotId(cardKey: string, anchorBallotId: string): string {
  return cardKey.startsWith("b:") ? cardKey.slice(2) : anchorBallotId;
}
