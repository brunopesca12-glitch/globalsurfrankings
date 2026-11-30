import { describe, expect, it } from "vitest";
import {
  comparisonWatchAllows,
  nextWatchCookie,
  opaqueId,
  setWatchAllows,
  watchCookieOptions,
  watchDwellMs,
  watchRequired,
  watchSecret,
  watchedClips,
  WATCH_CLIP_CAP,
  WATCH_COOKIE,
  WATCH_FLOOR_MS,
} from "@/lib/judge-watch";

const secret = "watch-test-secret";
const now = Date.parse("2026-11-30T12:00:00.000Z");

function served(
  existing: string | null | undefined,
  entryId: string,
  at = now,
  ballotId = "ballot-1",
  userId = "judge-1",
) {
  return nextWatchCookie({
    existing: existing ?? undefined,
    userId,
    ballotId,
    entryId,
    secret,
    now: at,
  });
}

function clips(token: string | null | undefined, userId = "judge-1", at = now + 60_000) {
  return watchedClips(token ?? undefined, userId, secret, at);
}

describe("judge video watch", () => {
  it("refuses the first vote with no cookie, another pair, or another judge", () => {
    expect(watchRequired()).toBe(true);
    expect(watchDwellMs()).toBe(WATCH_FLOOR_MS);
    expect(comparisonWatchAllows("drawn", "probe", [], secret, now)).toBe(false);
    expect(setWatchAllows(["drawn", "probe"], [], secret, now)).toBe(false);

    const pair = served(served(undefined, "drawn"), "probe");
    expect(pair).toBeTruthy();
    expect(pair).not.toContain("judge-1");
    expect(pair).not.toContain("drawn");
    expect(pair).not.toContain("probe");
    const watched = clips(pair);
    expect(watched.map((clip) => clip.id)).toEqual([
      opaqueId(secret, "entry", "drawn"),
      opaqueId(secret, "entry", "probe"),
    ]);
    expect(comparisonWatchAllows("drawn", "probe", watched, secret, now)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", watched, secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(comparisonWatchAllows("drawn", "other", watched, secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", clips(pair, "other-judge"), secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", [], "")).toBe(false);
  });

  it("keeps clips from every ballot and more than eight of them", () => {
    let token: string | null = null;
    token = served(token, "drawn", now, "ballot-1");
    token = served(token, "probe", now, "ballot-2");
    const watched = clips(token);
    expect(watched).toHaveLength(2);
    expect(comparisonWatchAllows("drawn", "probe", watched, secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(setWatchAllows(["drawn", "probe"], watched, secret, now + WATCH_FLOOR_MS)).toBe(true);

    for (let index = 0; index < 12; index += 1) {
      token = served(token, `clip-${index}`, now + index, `ballot-${index}`);
    }
    const many = clips(token);
    expect(many.length).toBeGreaterThan(8);
    expect(many.length).toBeLessThanOrEqual(WATCH_CLIP_CAP);
    expect(setWatchAllows(["drawn", "probe", "clip-11"], many, secret, now + 11 + WATCH_FLOOR_MS)).toBe(true);
    expect(watchSecret({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("");
    expect(nextWatchCookie({ existing: undefined, userId: "judge-1", ballotId: "ballot-1", entryId: "drawn", secret: "" })).toBeNull();
    expect(watchCookieOptions({ NODE_ENV: "production" } as NodeJS.ProcessEnv).secure).toBe(true);
    expect(WATCH_COOKIE).toBe("gsr-watch");
  });
});
