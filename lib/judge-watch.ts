import { createHmac, timingSafeEqual } from "node:crypto";

export const WATCH_COOKIE = "gsr-watch";

type WatchPayload = { u: string; b: string; e: string[]; exp: number };

/** Opaque id. The cookie is only signed, so the raw account and entry ids stay out of it. */
export function opaqueId(secret: string, kind: "user" | "ballot" | "entry", id: string): string {
  return createHmac("sha256", secret).update(`${kind}:${id}`).digest("base64url");
}

function same(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** From the second comparison on, both videos in the pair have to have been served. */
export function watchRequired(priorComparisons: number): boolean {
  return priorComparisons >= 1;
}

export function bothVideosWatched(input: {
  drawnEntryId: string;
  probeEntryId: string;
  watchedEntryIds: readonly string[];
  secret: string;
}): boolean {
  if (!input.secret) return false;
  const seen = new Set(input.watchedEntryIds);
  return (
    seen.has(opaqueId(input.secret, "entry", input.drawnEntryId)) &&
    seen.has(opaqueId(input.secret, "entry", input.probeEntryId))
  );
}

export function comparisonWatchAllows(
  priorComparisons: number,
  drawnEntryId: string,
  probeEntryId: string,
  watchedEntryIds: readonly string[],
  secret: string,
): boolean {
  if (!watchRequired(priorComparisons)) return true;
  return bothVideosWatched({ drawnEntryId, probeEntryId, watchedEntryIds, secret });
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

/** Signed cookie value after this video was served. Null when there is no secret. */
export function nextWatchCookie(input: {
  existing: string | undefined;
  userId: string;
  ballotId: string;
  entryId: string;
  secret: string;
  now?: number;
}): string | null {
  if (!input.secret) return null;
  const now = input.now ?? Date.now();
  const next = mergeWatch(readWatch(input.existing, input.secret, now), input, input.secret, now);
  return signWatch(next, input.secret);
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

export function signWatch(payload: WatchPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signBody(body, secret)}`;
}

export function readWatch(token: string | undefined, secret: string, now = Date.now()): WatchPayload | null {
  if (!token || !secret) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = signBody(body, secret);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as WatchPayload;
    if (!payload || payload.exp < now || !Array.isArray(payload.e)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function mergeWatch(
  existing: WatchPayload | null,
  input: { userId: string; ballotId: string; entryId: string },
  secret: string,
  now = Date.now(),
): WatchPayload {
  const exp = now + 2 * 60 * 60 * 1000;
  const user = opaqueId(secret, "user", input.userId);
  const ballot = opaqueId(secret, "ballot", input.ballotId);
  const entry = opaqueId(secret, "entry", input.entryId);
  if (!existing || !same(existing.u, user) || !same(existing.b, ballot) || existing.exp < now) {
    return { u: user, b: ballot, e: [entry], exp };
  }
  return { u: user, b: ballot, e: [...new Set([...existing.e, entry])].slice(-8), exp };
}

export function watchedEntryIds(
  token: string | undefined,
  userId: string,
  ballotId: string,
  secret: string,
  now = Date.now(),
): string[] {
  const payload = readWatch(token, secret, now);
  if (!payload || !secret) return [];
  if (!same(payload.u, opaqueId(secret, "user", userId))) return [];
  if (!same(payload.b, opaqueId(secret, "ballot", ballotId))) return [];
  return payload.e;
}
