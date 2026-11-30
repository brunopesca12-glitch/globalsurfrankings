import { createHmac, timingSafeEqual } from "node:crypto";
import { watchDwellMs, WATCH_FLOOR_MS } from "@/lib/watch-floor";

export const WATCH_COOKIE = "gsr-watch";
export { WATCH_FLOOR_MS, watchDwellMs };

export type WatchClip = { id: string; at: number; ms: number | null };

type WatchPayload = { u: string; b: string; e: WatchClip[]; exp: number };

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

/** From the second comparison on, both videos in the pair have to have been served and watched. */
export function watchRequired(priorComparisons: number): boolean {
  return priorComparisons >= 1;
}

function knownDuration(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

/**
 * Both clips served, and at least `watchDwellMs` since the later serve.
 * The first comparison (prior 0) does not ask for this.
 */
export function comparisonWatchAllows(
  priorComparisons: number,
  drawnEntryId: string,
  probeEntryId: string,
  clips: readonly WatchClip[],
  secret: string,
  now = Date.now(),
): boolean {
  if (!watchRequired(priorComparisons)) return true;
  return setWatchAllows([drawnEntryId, probeEntryId], clips, secret, now);
}

/** Every entry was served to this judge, and the dwell since the latest serve has passed. */
export function setWatchAllows(
  entryIds: readonly string[],
  clips: readonly WatchClip[],
  secret: string,
  now = Date.now(),
): boolean {
  if (!secret || entryIds.length === 0) return false;
  const byId = new Map(clips.map((clip) => [clip.id, clip]));
  const matched: WatchClip[] = [];
  for (const entryId of entryIds) {
    const clip = byId.get(opaqueId(secret, "entry", entryId));
    if (!clip) return false;
    matched.push(clip);
  }
  const servedAt = Math.max(...matched.map((clip) => clip.at));
  return now - servedAt >= watchDwellMs(matched.map((clip) => clip.ms));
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
  /** Known length in milliseconds. Unknown stays null and the wait is 10 seconds. */
  durationMs?: number | null;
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

function clipsOf(value: unknown): WatchClip[] | null {
  if (!Array.isArray(value)) return null;
  const clips: WatchClip[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const row = item as { id?: unknown; at?: unknown; ms?: unknown };
    if (typeof row.id !== "string" || row.id.length < 8 || row.id.length > 128) return null;
    if (typeof row.at !== "number" || !Number.isFinite(row.at)) return null;
    if (row.ms != null && knownDuration(typeof row.ms === "number" ? row.ms : null) == null) return null;
    clips.push({ id: row.id, at: row.at, ms: knownDuration(typeof row.ms === "number" ? row.ms : null) });
  }
  return clips;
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
    const clips = clipsOf(payload?.e);
    if (!payload || typeof payload.u !== "string" || typeof payload.b !== "string" || payload.exp < now || !clips) return null;
    return { u: payload.u, b: payload.b, e: clips, exp: payload.exp };
  } catch {
    return null;
  }
}

export function mergeWatch(
  existing: WatchPayload | null,
  input: { userId: string; ballotId: string; entryId: string; durationMs?: number | null },
  secret: string,
  now = Date.now(),
): WatchPayload {
  const exp = now + 2 * 60 * 60 * 1000;
  const user = opaqueId(secret, "user", input.userId);
  const ballot = opaqueId(secret, "ballot", input.ballotId);
  const entry = opaqueId(secret, "entry", input.entryId);
  const clip: WatchClip = { id: entry, at: now, ms: knownDuration(input.durationMs) };
  if (!existing || !same(existing.u, user) || !same(existing.b, ballot) || existing.exp < now) {
    return { u: user, b: ballot, e: [clip], exp };
  }
  const prior = existing.e.find((row) => row.id === entry);
  const nextClip: WatchClip = prior
    ? { id: entry, at: prior.at, ms: prior.ms ?? clip.ms }
    : clip;
  const rest = existing.e.filter((row) => row.id !== entry);
  return { u: user, b: ballot, e: [...rest, nextClip].slice(-8), exp };
}

export function watchedClips(
  token: string | undefined,
  userId: string,
  ballotId: string,
  secret: string,
  now = Date.now(),
): WatchClip[] {
  const payload = readWatch(token, secret, now);
  if (!payload || !secret) return [];
  if (!same(payload.u, opaqueId(secret, "user", userId))) return [];
  if (!same(payload.b, opaqueId(secret, "ballot", ballotId))) return [];
  return payload.e;
}

export function entryIdFromWatchSrc(src: string): string | null {
  const match = /^\/judge\/media\/watch\/([A-Za-z0-9_-]+)$/.exec(src);
  return match?.[1] ?? null;
}
