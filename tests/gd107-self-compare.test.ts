import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));
vi.mock("@/app/actions/ballot", () => ({
  placeWaveState: async () => ({ status: "idle" }),
}));
vi.mock("@/app/actions/desktop", () => ({
  skipConflict: async () => undefined,
  undoDesktop: async () => undefined,
}));

import { JudgeQueue, type QueueTile } from "@/components/desktop/JudgeQueue";
import { PairwiseStage } from "@/components/desktop/PairwiseStage";
import { comparableStack, deskPhase, neighborsAt, type Answer } from "@/lib/desktop-ux";

const original = [{ id: "a" }, { id: "b" }, { id: "c" }];

function afterSeal(place: number) {
  const next = original.map((row) => ({ id: row.id }));
  next.splice(place - 1, 0, { id: "new" });
  return next;
}

function walkNeighborIds(stack: readonly { id: string }[], start: number, incomingId: string): string[] {
  const seen: string[] = [];
  let place = start;
  const answers: Record<string, Answer> = {};
  for (let step = 0; step < 16; step += 1) {
    const phase = deskPhase(stack, place, answers, incomingId);
    expect(phase).not.toBeNull();
    if (!phase) break;
    if (phase.kind === "confirm") break;
    if (phase.kind === "disagree") {
      place = phase.implied;
      continue;
    }
    expect(phase.neighborId).not.toBe(incomingId);
    seen.push(phase.neighborId);
      // Agree with the wave above and disagree with the wave below, so the walk moves down.
      answers[phase.neighborId] = "neighbor";
  }
  return seen;
}

describe("self-compare invariant", () => {
  it("never names the new wave as a neighbor at the top, middle, or bottom", () => {
    for (const place of [1, 2, 4]) {
      const stale = afterSeal(place);
      const ends = neighborsAt(stale, place, "new");
      expect(ends).not.toBeNull();
      expect(ends?.above?.id).not.toBe("new");
      expect(ends?.below?.id).not.toBe("new");
      const phase = deskPhase(stale, place, {}, "new");
      expect(phase?.kind).toBe("watch");
      if (phase?.kind === "watch") expect(phase.neighborId).not.toBe("new");
    }
    expect(comparableStack(afterSeal(2), "new").map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("keeps a confirm after a stale refresh that put the just-placed wave back on the list", () => {
    expect(deskPhase(afterSeal(1), 1, { a: "incoming" }, "new")).toEqual({ kind: "confirm", place: 1 });
    expect(deskPhase(afterSeal(2), 2, { a: "neighbor", b: "incoming" }, "new")).toEqual({ kind: "confirm", place: 2 });
    expect(deskPhase(afterSeal(4), 4, { c: "neighbor" }, "new")).toEqual({ kind: "confirm", place: 4 });
  });

  it("walks after an inconsistent answer without ever comparing the new wave to itself", () => {
    const seen = walkNeighborIds(original, 2, "new");
    expect(seen.length).toBeGreaterThan(1);
    expect(seen).not.toContain("new");
    const staleWalk = walkNeighborIds(afterSeal(2), 2, "new");
    expect(staleWalk).not.toContain("new");
  });

  it("drops a tile whose entryId is the incoming wave", () => {
    const tiles = [
      { id: "ballot-a", entryId: "a" },
      { id: "new", entryId: "new" },
      { id: "ballot-b", entryId: "b" },
    ];
    expect(comparableStack(tiles, "new").map((row) => row.entryId)).toEqual(["a", "b"]);
  });

  it("does not render a pair when the stack still contains the incoming wave", () => {
    const html = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "en",
        category: "POOL RIDE",
        ballotId: "b1",
        initialPlace: 2,
        incoming: { id: "new", src: "/new" },
        stack: [
          { id: "a", src: "/a" },
          { id: "new", src: "/new" },
          { id: "b", src: "/b" },
        ],
        initialAnswers: { a: "neighbor", b: "incoming" },
      }),
    );
    expect(html).toContain('data-screen="4"');
    expect(html).not.toContain('data-testid="compare-neighbor"');
    expect(html).toContain("Confirm 2nd place");
    const watch = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "pt",
        category: "POOL RIDE",
        initialPlace: 1,
        incoming: { id: "new", src: "/new" },
        stack: [
          { id: "new", src: "/same" },
          { id: "a", src: "/a" },
        ],
      }),
    );
    expect(watch).toContain('data-testid="compare-neighbor"');
    expect(watch).toContain("/a");
    expect(watch).not.toContain("/same");
  });

  it("keeps the incoming wave off the Screen 1 list", () => {
    const tiles: QueueTile[] = [
      { rank: 1, entryId: "a", src: "/a" },
      { rank: 2, entryId: "new", src: "/new" },
      { rank: 3, entryId: "b", src: "/b" },
    ];
    const html = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "en",
        mode: "list",
        ballotId: "ballot-new",
        incomingSrc: "/in",
        incomingEntryId: "new",
        tiles,
      }),
    );
    expect(html).toContain("2 waves · scroll");
    expect(html).not.toContain('src="/new"');
    expect(html.match(/data-testid="place-slot-/g) ?? []).toHaveLength(3);
  });

  it("loads a stack that excludes the ballot wave and leaves confirm when that ballot is sealed", () => {
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    const confirm = readFileSync("app/judge/confirm/page.tsx", "utf8");
    const stage = readFileSync("components/desktop/PairwiseStage.tsx", "utf8");
    expect(queue).toContain("row.entryId !== ballot.entryId");
    expect(confirm).toContain('stack.status !== "OPEN"');
    expect(confirm).toContain("incomingId");
    expect(confirm).toContain("tile.entryId !== incomingId");
    expect(stage).toContain("comparableStack(stack, incoming.id)");
    expect(stage).toContain("neighbor.id === incoming.id");
    expect(readFileSync("lib/judge-queue.ts", "utf8")).toContain("row.entryId === ballot.entryId");
  });
});

describe("screen 1 expanded preview", () => {
  const tiles: QueueTile[] = Array.from({ length: 4 }, (_, index) => ({
    rank: index + 1,
    entryId: `e${index + 1}`,
    src: `/judge/media/stack/e${index + 1}`,
  }));

  it("expands one preview to a full-width 16:9 clip and keeps the slots above and below visible", () => {
    const en = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "en",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/in",
        tiles,
        initialExpanded: "e2",
      }),
    );
    const pt = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "pt",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/in",
        tiles,
        initialExpanded: "e2",
      }),
    );
    expect(en).toContain('data-expanded="1"');
    expect(en.match(/data-expanded="1"/g) ?? []).toHaveLength(1);
    expect(en).toContain("j3-th wide");
    expect(en).toContain("Collapse");
    expect(en).toContain('data-testid="collapse-preview-2"');
    expect(en).toContain('class="j3-gap show"');
    expect(en).toContain("+ place here");
    expect(pt).toContain("Recolher");
    expect(pt).toContain("+ colocar aqui");
    const expanded = (en.match(/<video\b[^>]*>/g) ?? []).find((tag) => tag.includes("/e2")) ?? "";
    expect(expanded.toLowerCase()).toContain("autoplay");
    expect(expanded).toContain("muted");
    expect(expanded.toLowerCase()).toContain("loop");
    expect(expanded.toLowerCase()).toContain("playsinline");
    expect(expanded).toContain("transform:none");
    expect(readFileSync("components/desktop/judge-v3.css", "utf8")).toContain("aspect-ratio: 16 / 9");
    expect(readFileSync("components/desktop/judge-v3.css", "utf8")).toContain(".j3-gap.show span");
  });
});
