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
  WATCH_COOKIE,
  WATCH_FLOOR_MS,
} from "@/lib/judge-watch";

const secret = "watch-test-secret";
const now = Date.parse("2026-11-30T12:00:00.000Z");

function served(existing: string | null | undefined, entryId: string, at = now, durationMs?: number | null, ballotId = "ballot-1", userId = "judge-1") {
  return nextWatchCookie({
    existing: existing ?? undefined,
    userId,
    ballotId,
    entryId,
    secret,
    now: at,
    durationMs,
  });
}

function clips(token: string | null | undefined, userId = "judge-1", ballotId = "ballot-1") {
  return watchedClips(token ?? undefined, userId, ballotId, secret, now + 60_000);
}

describe("judge video watch", () => {
  it("refuses a second vote with no cookie, another pair, another judge, or another ballot", () => {
    expect(watchRequired(0)).toBe(false);
    expect(comparisonWatchAllows(0, "drawn", "probe", [], secret, now)).toBe(true);
    expect(comparisonWatchAllows(1, "drawn", "probe", [], secret, now)).toBe(false);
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
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, now)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(comparisonWatchAllows(1, "drawn", "other", watched, secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", clips(pair, "other-judge"), secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", clips(pair, "judge-1", "ballot-2"), secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", [], "")).toBe(false);
  });

  it("uses the shorter known length, and 10 seconds when a length is unknown", () => {
    expect(watchDwellMs([3_000, 20_000])).toBe(3_000);
    expect(watchDwellMs([30_000, 40_000])).toBe(WATCH_FLOOR_MS);
    expect(watchDwellMs([4_000, null])).toBe(WATCH_FLOOR_MS);
    const token = served(served(undefined, "drawn", now, 3_000), "probe", now, 20_000);
    const watched = clips(token);
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, now + 2_999)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret, now + 3_000)).toBe(true);
    const unknown = served(served(undefined, "drawn"), "probe");
    expect(comparisonWatchAllows(1, "drawn", "probe", clips(unknown), secret, now + WATCH_FLOOR_MS - 1)).toBe(false);
    expect(comparisonWatchAllows(1, "drawn", "probe", clips(unknown), secret, now + WATCH_FLOOR_MS)).toBe(true);
  });

  it("requires every ranking clip, and refuses a ranking that is too fast", () => {
    const token = served(served(served(undefined, "a"), "b"), "c");
    const watched = clips(token);
    expect(setWatchAllows(["a", "b", "c"], watched, secret, now + WATCH_FLOOR_MS - 1)).toBe(false);
    expect(setWatchAllows(["a", "b", "c"], watched, secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(setWatchAllows(["a", "b", "missing"], watched, secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(watchSecret({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("");
    expect(nextWatchCookie({ existing: undefined, userId: "judge-1", ballotId: "ballot-1", entryId: "drawn", secret: "" })).toBeNull();
    expect(watchCookieOptions({ NODE_ENV: "production" } as NodeJS.ProcessEnv).secure).toBe(true);
    expect(WATCH_COOKIE).toBe("gsr-watch");
  });
});
