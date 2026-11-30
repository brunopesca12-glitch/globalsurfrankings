import { describe, expect, it } from "vitest";
import { feedWatchToken } from "@/lib/duel-token";

describe("feed watch token", () => {
  it("changes when the other side of the same ballot changes", () => {
    const first = feedWatchToken({
      kind: "live",
      ballotId: "ballot-1",
      leftSrc: "/judge/media/watch/drawn",
      rightSrc: "/judge/media/watch/probe-a",
    });
    const second = feedWatchToken({
      kind: "live",
      ballotId: "ballot-1",
      leftSrc: "/judge/media/watch/drawn",
      rightSrc: "/judge/media/watch/probe-b",
    });
    expect(first).not.toBe(second);
    expect(first).toContain("probe-a");
    expect(second).toContain("probe-b");
    expect(feedWatchToken({
      kind: "live",
      ballotId: "ballot-1",
      leftSrc: "/judge/media/watch/drawn",
      rightSrc: "/judge/media/watch/probe-b",
    })).toBe(second);
  });
});
