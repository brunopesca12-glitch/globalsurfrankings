import { describe, expect, it } from "vitest";
import {
  comparisonWatchAllows,
  nextWatchCookie,
  opaqueId,
  watchCookieOptions,
  watchRequired,
  watchSecret,
  watchedEntryIds,
  WATCH_COOKIE,
} from "@/lib/judge-watch";

const secret = "watch-test-secret";
const now = Date.parse("2026-11-30T12:00:00.000Z");

function served(existing: string | undefined, entryId: string) {
  return nextWatchCookie({
    existing,
    userId: "judge-1",
    ballotId: "ballot-1",
    entryId,
    secret,
    now,
  });
}

describe("judge video watch", () => {
  it("accepts the second vote only after both feed videos were served", () => {
    expect(watchRequired(0)).toBe(false);
    expect(comparisonWatchAllows(0, "drawn", "probe", [], secret)).toBe(true);
    expect(comparisonWatchAllows(1, "drawn", "probe", [], secret)).toBe(false);

    const afterDrawn = served(undefined, "drawn");
    const afterBoth = served(afterDrawn ?? undefined, "probe");
    expect(afterBoth).toBeTruthy();
    expect(afterBoth).not.toContain("judge-1");
    expect(afterBoth).not.toContain("drawn");
    expect(afterBoth).not.toContain("probe");
    expect(afterBoth).not.toContain("ballot-1");

    const watched = watchedEntryIds(afterBoth ?? undefined, "judge-1", "ballot-1", secret, now);
    expect(watched).toContain(opaqueId(secret, "entry", "drawn"));
    expect(watched).toContain(opaqueId(secret, "entry", "probe"));
    expect(comparisonWatchAllows(1, "drawn", "probe", watched, secret)).toBe(true);
    expect(watchedEntryIds(afterBoth ?? undefined, "other-judge", "ballot-1", secret, now)).toEqual([]);
    expect(comparisonWatchAllows(1, "drawn", "probe", [], "")).toBe(false);
  });

  it("fails closed in production when AUTH_SECRET is missing and sets Secure on the cookie", () => {
    expect(watchSecret({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("");
    expect(nextWatchCookie({ existing: undefined, userId: "judge-1", ballotId: "ballot-1", entryId: "drawn", secret: "" })).toBeNull();
    expect(watchCookieOptions({ NODE_ENV: "production" } as NodeJS.ProcessEnv).secure).toBe(true);
    expect(watchCookieOptions({ NODE_ENV: "test" } as NodeJS.ProcessEnv).secure).toBe(false);
    expect(watchCookieOptions().maxAge).toBe(2 * 60 * 60);
    expect(WATCH_COOKIE).toBe("gsr-watch");
  });
});
