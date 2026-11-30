import { createHmac, timingSafeEqual } from "node:crypto";

export const WATCH_COOKIE = "gsr-watch";

type WatchPayload = { u: string; b: string; e: string[]; exp: number };

/** From the second comparison on, both videos in the pair have to have been served. */
export function watchRequired(priorComparisons: number): boolean {
  return priorComparisons >= 1;
}

export function bothVideosWatched(input: {
  drawnEntryId: string;
  probeEntryId: string;
  watchedEntryIds: readonly string[];
}): boolean {
  const seen = new Set(input.watchedEntryIds);
  return seen.has(input.drawnEntryId) && seen.has(input.probeEntryId);
}

export function comparisonWatchAllows(
  priorComparisons: number,
  drawnEntryId: string,
  probeEntryId: string,
  watchedEntryIds: readonly string[],
): boolean {
  if (!watchRequired(priorComparisons)) return true;
  return bothVideosWatched({ drawnEntryId, probeEntryId, watchedEntryIds });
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
  now = Date.now(),
): WatchPayload {
  const exp = now + 2 * 60 * 60 * 1000;
  if (!existing || existing.u !== input.userId || existing.b !== input.ballotId || existing.exp < now) {
    return { u: input.userId, b: input.ballotId, e: [input.entryId], exp };
  }
  return { u: input.userId, b: input.ballotId, e: [...new Set([...existing.e, input.entryId])].slice(-8), exp };
}

export function watchedEntryIds(token: string | undefined, ballotId: string, secret: string, now = Date.now()): string[] {
  const payload = readWatch(token, secret, now);
  if (!payload || payload.b !== ballotId) return [];
  return payload.e;
}
