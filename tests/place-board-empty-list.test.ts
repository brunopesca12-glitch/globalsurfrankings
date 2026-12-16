import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PlaceBoard } from "@/components/PlaceBoard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("@/app/actions/ballot", () => ({
  placeWave: async () => undefined,
  placeWaveState: async () => ({ status: "idle" }),
}));

const base = {
  ballotId: "ballot-1",
  incomingSrc: "/demo-waves/ocean.mp4",
  eventLine: "Pool Ride",
  counter: "1 of 3",
};

describe("the judging screen names both rules, and drops the neighbour line on an empty list", () => {
  it("does not ask to rewatch neighbours when the list is empty", () => {
    const html = renderToStaticMarkup(createElement(PlaceBoard, { ...base, tiles: [], locale: "en" }));
    expect(html).toContain("Watch the wave, then confirm.");
    expect(html).not.toContain("Rewatch the wave above");
    expect(html).not.toContain("the wave below");
  });

  it("asks to rewatch the wave above and the wave below when the list has waves", () => {
    const html = renderToStaticMarkup(
      createElement(PlaceBoard, {
        ...base,
        tiles: [{ rank: 1, entryId: "entry-1", src: "/demo-waves/sand.mp4" }],
        locale: "en",
      }),
    );
    expect(html).toContain("Rewatch the wave above and the wave below, then confirm.");
    expect(html).not.toContain("Watch the wave, then confirm.");
  });
});
