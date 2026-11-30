import { createHmac, timingSafeEqual } from "node:crypto";
import { WATCH_FLOOR_MS } from "@/lib/watch-floor";

export const WATCH_COOKIE = "gsr-watch";
export const WATCH_CLIP_CAP = 48;
export { WATCH_FLOOR_MS, watchDwellMs } from "@/lib/watch-floor";

export type WatchClip = { id: string; b: string; at: number };

type WatchPayload = { u: string; exp: number; e: WatchClip[] };

/** Opaque id stored in the cookie. The raw account, ballot, and entry ids stay out. */
export function opaqueId(secret: string, kind: "user" | "ballot" | "entry", id: string): string {
  return createHmac("sha256", secret).update(`${kind}:${id}`).digest("base64url").slice(0, 16);
}

function same(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Every comparison requires both clips served. The first one is not exempt. */
export function watchRequired(): boolean {
  return true;
}

/** Both clips served, and at least 10 seconds since the later serve. */
export function comparisonWatchAllows(
  drawnEntryId: string,
  probeEntryId: string,
  clips: readonly WatchClip[],
  secret: string,
  now = Date.now(),
): boolean {
  return setWatchAllows([drawnEntryId, probeEntryId], clips, secret, now);
}

/** Every entry was served to this judge, and 10 seconds have passed since the latest serve. */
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
  return now - servedAt >= WATCH_FLOOR_MS;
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
  const body = Buffer.from(JSON.stringify({ u: payload.u, x: payload.exp, e: payload.e.map((clip) => [clip.id, clip.b, clip.at]) })).toString(
    "base64url",
  );
  return `${body}.${signBody(body, secret)}`;
}

function clipsOf(value: unknown): WatchClip[] | null {
  if (!Array.isArray(value)) return null;
  const clips: WatchClip[] = [];
  for (const item of value) {
    if (!Array.isArray(item) || item.length < 3) return null;
    const [id, ballot, at] = item;
    if (typeof id !== "string" || id.length < 8 || id.length > 32) return null;
    if (typeof ballot !== "string" || ballot.length < 8 || ballot.length > 32) return null;
    if (typeof at !== "number" || !Number.isFinite(at)) return null;
    clips.push({ id, b: ballot, at });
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
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { u?: unknown; x?: unknown; e?: unknown };
    const clips = clipsOf(payload?.e);
    if (typeof payload?.u !== "string" || typeof payload.x !== "number" || payload.x < now || !clips) return null;
    return { u: payload.u, exp: payload.x, e: clips };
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
  const clip: WatchClip = { id: entry, b: ballot, at: now };
  if (!existing || !same(existing.u, user) || existing.exp < now) {
    return { u: user, exp, e: [clip] };
  }
  const prior = existing.e.find((row) => row.id === entry);
  const nextClip: WatchClip = prior ? { id: entry, b: ballot, at: prior.at } : clip;
  const rest = existing.e.filter((row) => row.id !== entry);
  const e = [...rest, nextClip].sort((left, right) => left.at - right.at).slice(-WATCH_CLIP_CAP);
  return { u: user, exp, e };
}

/** Every clip this judge was served, across ballots. Another judge's cookie reads as empty. */
export function watchedClips(token: string | undefined, userId: string, secret: string, now = Date.now()): WatchClip[] {
  const payload = readWatch(token, secret, now);
  if (!payload || !secret) return [];
  if (!same(payload.u, opaqueId(secret, "user", userId))) return [];
  return payload.e;
}

export function entryIdFromWatchSrc(src: string): string | null {
  const match = /^\/judge\/media\/watch\/([A-Za-z0-9_-]+)$/.exec(src);
  return match?.[1] ?? null;
}
