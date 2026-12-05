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

function signStamp(name: string, at: number, secret: string): string {
  const body = String(at);
  return `${body}.${signBody(`${name}:${body}`, secret)}`;
}

function readStamp(name: string, value: string | undefined, secret: string, now: number): number | null {
  if (!value || !secret) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const at = Number(body);
  if (!Number.isFinite(at)) return null;
  const expected = signBody(`${name}:${body}`, secret);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  if (at + 2 * 60 * 60 * 1000 < now) return null;
  return at;
}

export type WatchJar = {
  get(name: string): { value: string } | undefined;
  getAll(): WatchCookie[];
  set(name: string, value: string, options: ReturnType<typeof watchCookieOptions>): void;
};

export function clearLegacyWatch(jar: Pick<WatchJar, "set">): void {
  jar.set(LEGACY_WATCH_COOKIE, "", { ...watchCookieOptions(), maxAge: 0 });
}

/** One cookie for this clip. Does not read or rewrite any other clip's cookie. */
export function rememberWatch(
  jar: WatchJar,
  input: { userId: string; ballotId: string; entryId: string; secret: string; now?: number },
): void {
  clearLegacyWatch(jar);
  if (!input.secret) return;
  const now = input.now ?? Date.now();
  const name = watchCookieName(input.secret, input.userId, input.ballotId, input.entryId);
  const prior = readStamp(name, jar.get(name)?.value, input.secret, now);
  const at = prior ?? now;
  jar.set(name, signStamp(name, at, input.secret), watchCookieOptions());
  const ours = jar
    .getAll()
    .filter((cookie) => cookie.name.startsWith(WATCH_COOKIE_PREFIX))
    .map((cookie) => ({ name: cookie.name, at: readStamp(cookie.name, cookie.value, input.secret, now) }))
    .filter((cookie): cookie is { name: string; at: number } => cookie.at != null)
    .sort((left, right) => left.at - right.at);
  const extra = ours.length - WATCH_CLIP_CAP;
  if (extra <= 0) return;
  const options = { ...watchCookieOptions(), maxAge: 0 };
  for (const stale of ours.slice(0, extra)) {
    if (stale.name === name) continue;
    jar.set(stale.name, "", options);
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

/** Both clips served on this ballot, and at least 10 seconds since the later serve. */
export function comparisonWatchAllows(
  drawnEntryId: string,
  probeEntryId: string,
  ballotId: string,
  userId: string,
  cookies: readonly WatchCookie[],
  secret: string,
  now = Date.now(),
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
  );
}

/**
 * Milliseconds still to wait for the 10 s floor. 0 when every clip was served
 * and the floor has passed. If a clip was not served, the full floor remains.
 */
export function watchFloorRemainingMs(
  pairs: readonly { ballotId: string; entryId: string }[],
  cookies: readonly WatchCookie[],
  userId: string,
  secret: string,
  now = Date.now(),
): number {
  if (!secret || pairs.length === 0) return WATCH_FLOOR_MS;
  const times: number[] = [];
  for (const pair of pairs) {
    const at = clipServedAt(cookies, userId, pair.ballotId, pair.entryId, secret, now);
    if (at == null) return WATCH_FLOOR_MS;
    times.push(at);
  }
  const elapsed = now - Math.max(...times);
  return elapsed >= WATCH_FLOOR_MS ? 0 : WATCH_FLOOR_MS - elapsed;
}

/** Every pair was served to this judge, and 10 seconds have passed since the latest serve. */
export function setWatchAllows(
  pairs: readonly { ballotId: string; entryId: string }[],
  cookies: readonly WatchCookie[],
  userId: string,
  secret: string,
  now = Date.now(),
): boolean {
  return watchFloorRemainingMs(pairs, cookies, userId, secret, now) === 0;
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
