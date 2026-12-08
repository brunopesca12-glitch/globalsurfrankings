import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StackFeed } from "@/components/StackFeed";
import { WaveClip } from "@/components/WaveClip";
import { feedGaps, gapText, placeStorageKey, validPlace } from "@/lib/stack-feed";

const tiles = Array.from({ length: 37 }, (_, index) => ({
  rank: index + 1,
  entryId: `e${index + 1}`,
  src: `/judge/media/stack/e${index + 1}`,
}));

describe("desktop list (two-column placement screen)", () => {
  it("has a gap above #1, between every two waves, and below the last", () => {
    expect(feedGaps(0)).toEqual([1]);
    expect(feedGaps(3)).toEqual([1, 2, 3, 4]);
    expect(feedGaps(37)).toHaveLength(38);
    expect(gapText("en", 1, 37)).toBe("At the top, above #1");
    expect(gapText("en", 16, 37)).toBe("Between #15 and #16");
    expect(gapText("en", 38, 37)).toBe("At the bottom, below #37");
    expect(gapText("pt", 16, 37)).toBe("Entre a #15 e a #16");
  });

  it("only restores a place the server would accept", () => {
    expect(validPlace("16", 37)).toBe(16);
    expect(validPlace(38, 37)).toBe(38);
    expect(validPlace("39", 37)).toBeNull();
    expect(validPlace("0", 37)).toBeNull();
    expect(validPlace("1.5", 37)).toBeNull();
    expect(validPlace(null, 37)).toBeNull();
    expect(validPlace("", 37)).toBeNull();
    expect(placeStorageKey("b1")).toBe("gsr:ballot-place:b1");
  });

  it("renders 37 waves with no clip source on open, 38 Place here buttons, and marks the pick", () => {
    const html = renderToStaticMarkup(
      createElement(StackFeed, { tiles, place: 16, onPick: () => undefined, disabled: false, locale: "en" }),
    );
    const videos = html.match(/<video\b[^>]*>/g) ?? [];
    expect(videos).toHaveLength(37);
    for (const tag of videos) {
      expect(tag).not.toMatch(/\ssrc=/);
      expect(tag).toContain('preload="none"');
      expect(tag.toLowerCase()).not.toContain("autoplay");
      expect(tag).toContain("controls");
    }
    // 38 gaps: 37 buttons + the picked one shown as a marker.
    expect(html.match(/data-testid="place-here"/g) ?? []).toHaveLength(37);
    expect(html).toContain('data-testid="feed-pick" data-place="16"');
    expect(html).toContain("Between #15 and #16");
    expect(html).toContain("#37");
  });

  it("a manual clip never autoplays; the default clip still does", () => {
    const manual = renderToStaticMarkup(createElement(WaveClip, { src: "/a.mp4", controls: true, manual: true, preload: "none" }));
    expect(manual.toLowerCase()).not.toContain("autoplay");
    const auto = renderToStaticMarkup(createElement(WaveClip, { src: "/a.mp4", controls: true }));
    expect(auto.toLowerCase()).toContain("autoplay");
  });

  it("keeps every placement gate and the mobile list, and plays one list clip at a time", () => {
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    // Same gates as before: neighbours, 10 s on the new wave, server re-arm.
    expect(board).toContain("insertionConfirmReady");
    expect(board).toContain("confirmGate(");
    expect(board).toContain("onReady={noteNeighborReady}");
    expect(board).toContain("floorFromRemaining(state.remainingMs ?? WATCH_FLOOR_MS, at)");
    // Mobile list unchanged, only rendered once the width is known.
    expect(board).toContain('<WaveClip className="h-12 w-20 bg-ocean object-cover" preload="metadata" src={tile.src} />');
    expect(board).toContain("desktop === false ?");
    expect(board).toContain("<StackFeed");
    expect(board).toContain("placeStorageKey(ballotId)");
    const feed = readFileSync("components/StackFeed.tsx", "utf8");
    expect(feed).toContain("previous.pause()");
    expect(feed).toContain("IntersectionObserver");
    expect(feed).toContain('preload={near ? "metadata" : "none"}');
  });
});

describe("picked-gap marker wording (approved 08/12)", () => {
  it("EN says 'The new wave goes here' and PT says 'A onda nova vai aqui'", () => {
    const en = renderToStaticMarkup(
      createElement(StackFeed, { tiles, place: 16, onPick: () => undefined, disabled: false, locale: "en" }),
    );
    const pt = renderToStaticMarkup(
      createElement(StackFeed, { tiles, place: 16, onPick: () => undefined, disabled: false, locale: "pt" }),
    );
    expect(en).toContain("The new wave goes here");
    expect(pt).toContain("A onda nova vai aqui");
    expect(pt).not.toContain("A onda nova fica aqui");
  });
});
