import { describe, expect, it } from "vitest";
import {
  bothVideosWatched,
  comparisonWatchAllows,
  mergeWatch,
  readWatch,
  signWatch,
  watchRequired,
  watchedEntryIds,
} from "@/lib/judge-watch";

const secret = "watch-test-secret";

describe("judge video watch", () => {
  it("lets the first comparison through and blocks the later ones until both videos were served", () => {
    expect(watchRequired(0)).toBe(false);
    expect(comparisonWatchAllows(0, "drawn", "probe", [])).toBe(true);
    expect(watchRequired(1)).toBe(true);
    expect(comparisonWatchAllows(1, "drawn", "probe", ["drawn"])).toBe(false);
    expect(comparisonWatchAllows(2, "drawn", "probe", ["probe"])).toBe(false);
    expect(bothVideosWatched({ drawnEntryId: "drawn", probeEntryId: "probe", watchedEntryIds: ["drawn", "probe"] })).toBe(true);
    expect(comparisonWatchAllows(3, "drawn", "probe", ["drawn", "probe"])).toBe(true);
  });

  it("keeps a signed watch list for one ballot and drops a tampered cookie", () => {
    const now = Date.parse("2026-11-30T12:00:00.000Z");
    const first = mergeWatch(null, { userId: "judge", ballotId: "ballot", entryId: "drawn" }, now);
    const both = mergeWatch(first, { userId: "judge", ballotId: "ballot", entryId: "probe" }, now);
    const token = signWatch(both, secret);
    expect(watchedEntryIds(token, "ballot", secret, now)).toEqual(["drawn", "probe"]);
    expect(watchedEntryIds(token, "other", secret, now)).toEqual([]);
    expect(readWatch(`${token}x`, secret, now)).toBeNull();
    expect(readWatch(token, "other-secret", now)).toBeNull();
  });
});
