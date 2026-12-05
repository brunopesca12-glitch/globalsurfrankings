import { describe, expect, it } from "vitest";
import {
  comparisonWatchAllows,
  rememberWatch,
  setWatchAllows,
  watchFloorRemainingMs,
  rankWatchBallotId,
  watchCookieName,
  watchCookieOptions,
  watchRequired,
  watchSecret,
  WATCH_CLIP_CAP,
  WATCH_COOKIE_PREFIX,
  WATCH_FLOOR_MS,
  type WatchJar,
} from "@/lib/judge-watch";

const secret = "watch-test-secret";
const now = Date.parse("2026-11-30T12:00:00.000Z");

function jar(): WatchJar & { all: () => { name: string; value: string }[]; cleared: number[] } {
  const map = new Map<string, string>();
  const cleared: number[] = [];
  return {
    cleared,
    get(name) {
      const value = map.get(name);
      return value ? { value } : undefined;
    },
    getAll() {
      return [...map.entries()].map(([name, value]) => ({ name, value }));
    },
    set(name, value, options?: { maxAge?: number }) {
      if (name === "gsr-watch") cleared.push(options?.maxAge ?? -1);
      if (!value || options?.maxAge === 0) map.delete(name);
      else map.set(name, value);
    },
    all() {
      return this.getAll();
    },
  };
}

describe("one cookie per clip", () => {
  it("keeps both clips when two serves happen together", async () => {
    expect(watchRequired()).toBe(true);
    const store = jar();
    await Promise.all([
      Promise.resolve().then(() =>
        rememberWatch(store, { userId: "judge-1", ballotId: "ballot-1", entryId: "drawn", secret, now }),
      ),
      Promise.resolve().then(() =>
        rememberWatch(store, { userId: "judge-1", ballotId: "ballot-1", entryId: "probe", secret, now }),
      ),
    ]);
    expect(store.all()).toHaveLength(2);
    expect(store.cleared).toContain(0);
    expect(store.all().every((cookie) => cookie.name.startsWith(WATCH_COOKIE_PREFIX))).toBe(true);
    expect(store.all().join(" ")).not.toContain("judge-1");
    expect(store.all().join(" ")).not.toContain("drawn");
    const cookies = store.all();
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", cookies, secret, now)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", cookies, secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "other-judge", cookies, secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows("drawn", "other", "ballot-1", "judge-1", cookies, secret, now + WATCH_FLOOR_MS)).toBe(false);
    expect(comparisonWatchAllows("drawn", "probe", "ballot-1", "judge-1", [], "")).toBe(false);
  });

  it("saves a ranking after eight separate clip cookies, and drops past the cap", () => {
    const store = jar();
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (const entryId of ids) {
      rememberWatch(store, { userId: "judge-1", ballotId: `ballot-${entryId}`, entryId, secret, now });
    }
    expect(store.all()).toHaveLength(8);
    const pairs = ids.map((entryId) => ({ ballotId: `ballot-${entryId}`, entryId }));
    expect(setWatchAllows(pairs, store.all(), "judge-1", secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now + 4_000)).toBe(6_000);
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now + WATCH_FLOOR_MS)).toBe(0);
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now + 3_000)).toBe(7_000);
    for (let index = 0; index < WATCH_CLIP_CAP; index += 1) {
      rememberWatch(store, {
        userId: "judge-1",
        ballotId: "extra",
        entryId: `extra-${index}`,
        secret,
        now: now + index + 1,
      });
    }
    expect(WATCH_CLIP_CAP).toBe(40);
    expect(WATCH_FLOOR_MS).toBe(10_000);
    expect(store.all().length).toBeLessThanOrEqual(WATCH_CLIP_CAP);
    expect(watchSecret({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("");
    expect(watchCookieOptions({ NODE_ENV: "production" } as NodeJS.ProcessEnv).secure).toBe(true);
    expect(watchCookieOptions().path).toBe("/");
    expect(watchCookieOptions().maxAge).toBe(2 * 60 * 60);
    expect(watchCookieName(secret, "judge-1", "ballot-1", "drawn").startsWith(WATCH_COOKIE_PREFIX)).toBe(true);
    expect(rankWatchBallotId("b:sealed-1", "open-1")).toBe("sealed-1");
    expect(rankWatchBallotId("p:peer-1", "open-1")).toBe("open-1");
  });
});

describe("watch floor remaining time", () => {
  it("returns the leftover ms, or the full floor when a clip was not served", () => {
    const store = jar();
    rememberWatch(store, { userId: "judge-1", ballotId: "ballot-1", entryId: "drawn", secret, now });
    const pairs = [{ ballotId: "ballot-1", entryId: "drawn" }];
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now)).toBe(WATCH_FLOOR_MS);
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now + 2_500)).toBe(7_500);
    expect(watchFloorRemainingMs(pairs, store.all(), "judge-1", secret, now + WATCH_FLOOR_MS)).toBe(0);
    expect(setWatchAllows(pairs, store.all(), "judge-1", secret, now + 9_999)).toBe(false);
    expect(setWatchAllows(pairs, store.all(), "judge-1", secret, now + WATCH_FLOOR_MS)).toBe(true);
    expect(watchFloorRemainingMs(pairs, store.all(), "other-judge", secret, now + WATCH_FLOOR_MS)).toBe(WATCH_FLOOR_MS);
    expect(watchFloorRemainingMs([], store.all(), "judge-1", secret, now)).toBe(WATCH_FLOOR_MS);
  });
});
