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
import { FRESH_PLAY, notePlayback, openClipFullscreen } from "@/lib/clip-play";
import {
  compareKeyAction,
  compareSlotLabel,
  confirmSummary,
  confirmTitle,
  contextChips,
  deskPhase,
  goesHereLabel,
  pickPlaceLabel,
  type Answer,
} from "@/lib/desktop-ux";
import { ballotsFromOpenings } from "@/lib/public-log/openings";
import { canonicalize } from "@/lib/public-log/jcs";
import { acceptedPairs, canonicalBallotItem, pairsField } from "@/lib/pair-answers";

const tiles: QueueTile[] = Array.from({ length: 9 }, (_, index) => ({
  rank: index + 1,
  entryId: `e${index + 1}`,
  src: `/judge/media/stack/e${index + 1}`,
}));

const stack = tiles.map((tile) => ({ id: tile.entryId, src: tile.src }));

const FORBIDDEN = ["verificável", "auditável", "verifiable", "auditable", "can be checked"];

function screen1(locale: "en" | "pt", slot: number | null = null) {
  return renderToStaticMarkup(
    createElement(JudgeQueue, {
      locale,
      mode: "list",
      category: "Pool Ride · Men's Open",
      ballotId: "b1",
      incomingSrc: "/judge/media/b1/drawn",
      tiles,
      toward: 1,
      initialSlot: slot,
    }),
  );
}

function videos(html: string): string[] {
  return html.match(/<video\b[^>]*>/g) ?? [];
}

describe("julgamento v3 screens", () => {
  it("screen 1 shows the new wave, hover gaps, and a disabled pick before a place is chosen", () => {
    const en = screen1("en");
    const pt = screen1("pt");
    expect(en).toContain('data-screen="1"');
    expect(en).toContain('data-testid="judge-incoming"');
    expect(en.toLowerCase()).toContain("autoplay");
    expect(en).toContain("New wave · plays on loop");
    expect(en).toContain("Where does it go?");
    expect(en).toContain("Your list");
    expect(en).toContain("9 waves · scroll");
    expect(en).toContain("▲ BETTER");
    expect(en).toContain(pickPlaceLabel("en"));
    const pick = en.match(/<button\b[^>]*data-testid="compare-confirm"[^>]*>/)?.[0] ?? "";
    expect(pick).toContain("disabled");
    expect(en).toContain(pickPlaceLabel("en"));
    expect(en).toContain("+ place here");
    expect(en).not.toContain("+ Place here ·");
    expect(en).not.toContain("Ties");
    expect(en).not.toContain("I know this surfer");
    expect(en).toContain("⚑ Report this wave");
    expect(en).toContain("1 of 3 for your next entry");
    expect(pt).toContain("Onda nova · toca em loop");
    expect(pt).toContain("Onde ela entra?");
    expect(pt).toContain("Sua lista");
    expect(pt).toContain("9 ondas · role");
    expect(pt).toContain("▲ MELHOR");
    expect(pt).toContain(pickPlaceLabel("pt"));
    expect(pt).toContain("+ colocar aqui");
    expect(pt).toContain("⚑ Denunciar esta onda");
    expect(pt).toContain("1 de 3 para o próximo envio");
    for (const html of [en, pt]) {
      expect(html).toContain('data-testid="judge-list"');
      expect(html.match(/data-testid="place-slot-/g) ?? []).toHaveLength(10);
      for (const tag of videos(html)) {
        expect(tag).toContain("transform:none");
        expect(tag.toLowerCase()).not.toMatch(/scalex|rotatey|rotate\(/);
      }
      const hero = videos(html)[0] ?? "";
      expect(hero).toContain("muted");
      expect(hero.toLowerCase()).toContain("playsinline");
      expect(hero.toLowerCase()).toContain("autoplay");
      expect(hero.toLowerCase()).toContain("loop");
    }
    const thumbs = videos(en).slice(1);
    expect(thumbs).toHaveLength(9);
    for (const tag of thumbs) expect(tag.toLowerCase()).not.toContain("autoplay");
  });

  it("screen 1 inserts the lime bar and the compare label for the chosen gap", () => {
    const en = screen1("en", 8);
    const pt = screen1("pt", 8);
    expect(en).toContain('data-testid="list-insert" data-place="8"');
    expect(en).toContain(goesHereLabel(8, "en"));
    expect(en).toContain(compareSlotLabel(8, 9, "en"));
    expect(en).toContain("Compare with #7 and #8 →");
    expect(pt).toContain(goesHereLabel(8, "pt"));
    expect(pt).toContain("Comparar com a #7 e a #8 →");
    expect(screen1("en", 1)).toContain("Compare with #1 →");
    expect(screen1("pt", 1)).toContain("Comparar com a #1 →");
    expect(screen1("en", 10)).toContain("Compare with #9 →");
    expect(screen1("pt", 10)).toContain("Comparar com a #9 →");
    expect(en.match(/data-testid="place-slot-/g) ?? []).toHaveLength(9);
  });

  it("an empty list offers Place as #1 only after the first wave has played to the end", () => {
    const closed = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "en",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/judge/media/b1/drawn",
        tiles: [],
      }),
    );
    const open = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "pt",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/judge/media/b1/drawn",
        tiles: [],
        initialWatched: true,
      }),
    );
    expect(closed).toContain("Place as #1");
    const closedBtn = closed.match(/<button\b[^>]*data-testid="place-first"[^>]*>/)?.[0] ?? "";
    expect(closedBtn).toContain("disabled");
    expect(closed).toContain("Watch the first wave in full once.");
    expect(closed).toContain("#1 — Your list is empty. This wave becomes #1.");
    const closedCard = closed.match(/<button\b[^>]*data-testid="place-first-card"[^>]*>/)?.[0] ?? "";
    expect(closedCard).toContain("disabled");
    const hero = videos(closed)[0] ?? "";
    expect(hero.toLowerCase()).not.toContain("loop");
    expect(open).toContain("Colocar como nº 1");
    const openBtn = open.match(/<button\b[^>]*data-testid="place-first"[^>]*>/)?.[0] ?? "";
    expect(openBtn).not.toContain("disabled");
    expect(open).toContain("#1 — Sua lista está vazia. Esta onda vira nº 1.");
    const openCard = open.match(/<button\b[^>]*data-testid="place-first-card"[^>]*>/)?.[0] ?? "";
    expect(openCard).not.toContain("disabled");
  });

  it("screens 2 and 3 play both clips together and keep the answers off until this pair is watched", () => {
    const both = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "en",
        category: "POOL RIDE · MEN'S OPEN",
        ballotId: "b1",
        initialPlace: 8,
        incoming: { id: "new", src: "/judge/media/b1/drawn" },
        stack,
        backHref: "/judge",
        initialWatched: { neighbor: true, incoming: true },
      }),
    );
    const half = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "pt",
        category: "POOL RIDE · MEN'S OPEN",
        ballotId: "b1",
        initialPlace: 8,
        incoming: { id: "new", src: "/judge/media/b1/drawn" },
        stack,
        backHref: "/pt/judge",
        initialAnswers: { e7: "neighbor" },
        initialWatched: { neighbor: false, incoming: true },
      }),
    );
    expect(both).toContain('data-screen="2"');
    expect(both).toContain('data-testid="compare-neighbor"');
    expect(both).toContain('data-testid="compare-incoming"');
    expect(both).toContain("j3-pair");
    expect(both).toContain("j3-newedge");
    expect(both).toContain("#7 is better");
    expect(both).toContain("The new wave is better");
    expect(both).toContain("✓ watched");
    expect(both).toContain("× Back to my list");
    expect(both).toContain("Compare 1 of 2");
    expect(both).toContain(">NEW<");
    expect(both).not.toContain("Watch both to answer");
    expect(videos(both)).toHaveLength(2);
    for (const tag of videos(both)) {
      expect(tag).toContain("transform:none");
      expect(tag.toLowerCase()).toContain("autoplay");
      expect(tag.toLowerCase()).toContain("loop");
      expect(tag).toContain("muted");
      expect(tag.toLowerCase()).toContain("playsinline");
    }
    expect(half).toContain('data-screen="3"');
    expect(half).toContain("assistindo…");
    expect(half).toContain("✓ assistida");
    expect(half.match(/Assista às duas para responder/g) ?? []).toHaveLength(2);
    expect(half).toContain("× Voltar à minha lista");
    expect(half).toContain("Comparar 2 de 2");
    expect(half).toContain(">NOVA<");
    expect(half).toContain('class="lit"');
  });

  it("screen 4 confirms the ordinal, the frames, and the pairwise answers", () => {
    const answers = { e7: "neighbor" as const, e8: "incoming" as const };
    const en = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "en",
        category: "POOL RIDE · MEN'S OPEN",
        ballotId: "b1",
        initialPlace: 8,
        incoming: { id: "new", src: "/judge/media/b1/drawn" },
        stack,
        backHref: "/judge",
        initialAnswers: answers,
      }),
    );
    const pt = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "pt",
        category: "POOL RIDE · MEN'S OPEN",
        ballotId: "b1",
        initialPlace: 8,
        incoming: { id: "new", src: "/judge/media/b1/drawn" },
        stack,
        backHref: "/pt/judge",
        initialAnswers: answers,
      }),
    );
    expect(en).toContain('data-screen="4"');
    expect(en).toContain(confirmTitle(8, "en"));
    expect(en).toContain(confirmSummary(8, 9, "en"));
    expect(en).toContain("Confirm 8th place");
    expect(en).toContain("#7 · stays 7th");
    expect(en).toContain("New wave · 8th");
    expect(en).toContain("#8 · becomes 9th");
    expect(en).toContain("Compare again");
    expect(en).toContain("Change my pick");
    expect(en).toContain(`value="${pairsField(stack, 8, answers).replace(/"/g, "&quot;")}"`);
    expect(pt).toContain("A onda nova vai para o 8º");
    expect(pt).toContain("Pior que a #7, melhor que a #8 — suas respostas batem com a sua escolha.");
    expect(pt).toContain("Confirmar o 8º lugar");
    expect(pt).toContain("#7 · continua em 7º");
    expect(pt).toContain("#8 · vira 9º");
    expect(pt).toContain("Comparar de novo");
    expect(pt).toContain("Mudar minha escolha");
    for (const html of [en, pt]) {
      expect(videos(html)).toHaveLength(3);
      for (const tag of videos(html)) {
        expect(tag).toContain("transform:none");
        expect(tag.toLowerCase()).not.toContain("autoplay");
      }
    }
  });

  it("shows Placed Nth · Undo and drops it on a timer", () => {
    const en = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "en",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/in",
        tiles,
        justPlaced: 8,
        undoId: "b0",
      }),
    );
    const pt = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "pt",
        mode: "list",
        ballotId: "b1",
        incomingSrc: "/in",
        tiles,
        justPlaced: 8,
        undoId: "b0",
      }),
    );
    expect(en).toContain('data-testid="placed-toast"');
    expect(en).toContain("Placed 8th");
    expect(en).toContain("Undo");
    expect(en).toContain('name="ballotId" value="b0"');
    expect(pt).toContain("Colocada em 8º");
    expect(pt).toContain("Desfazer");
    expect(readFileSync("components/desktop/JudgeQueue.tsx", "utf8")).toContain("PLACED_TOAST_MS");
  });
});

describe("watch floor, keys, fullscreen, and contradictions", () => {
  it("counts a clip as watched only after one full play, and a new pair starts over", () => {
    const scrub = notePlayback(FRESH_PLAY, 1, 12);
    expect(scrub.watched).toBe(false);
    const end = notePlayback(scrub, 11.9, 12);
    expect(end.watched).toBe(true);
    const looped = notePlayback({ max: 11.5, watched: false }, 0.1, 12);
    expect(looped.watched).toBe(true);
    const again = notePlayback(FRESH_PLAY, 11.9, 12);
    expect(again.watched).toBe(true);
    expect(notePlayback(FRESH_PLAY, 0.2, 12).watched).toBe(false);
  });

  it("answers with ← and → only when both clips of the pair are watched, and Escape leaves fullscreen", () => {
    expect(compareKeyAction("ArrowLeft", false, false)).toBeNull();
    expect(compareKeyAction("ArrowRight", false, true)).toBeNull();
    expect(compareKeyAction("ArrowLeft", true, false)).toBe("neighbor");
    expect(compareKeyAction("ArrowRight", true, false)).toBe("incoming");
    expect(compareKeyAction("Escape", false, true)).toBe("exit");
    expect(compareKeyAction("Escape", true, true)).toBe("exit");
    expect(compareKeyAction("Escape", true, false)).toBeNull();
    const calls: string[] = [];
    openClipFullscreen({
      requestFullscreen: () => {
        calls.push("full");
        return Promise.resolve();
      },
    });
    expect(calls).toEqual(["full"]);
    const stage = readFileSync("components/desktop/PairwiseStage.tsx", "utf8");
    const clip = readFileSync("components/desktop/JudgeClip.tsx", "utf8");
    expect(stage).toContain("compareKeyAction");
    expect(stage).toContain("exitFullscreen");
    expect(clip).toContain("openClipFullscreen");
    expect(clip).toContain('transform: "none"');
  });

  it("moves the wave and compares again with no 2-round cap", () => {
    const ids = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id }));
    let place = 1;
    const answers: Record<string, Answer> = {};
    const moves: number[] = [];
    for (let step = 0; step < 12; step += 1) {
      const phase = deskPhase(ids, place, answers);
      expect(phase).not.toBeNull();
      if (!phase) break;
      if (phase.kind === "confirm") break;
      if (phase.kind === "disagree") {
        moves.push(phase.implied);
        place = phase.implied;
        continue;
      }
      answers[phase.neighborId] = phase.slot === "below" ? "neighbor" : "incoming";
    }
    expect(moves.length).toBeGreaterThan(2);
    expect(deskPhase(ids, place, answers)).toEqual({ kind: "confirm", place: ids.length + 1 });
    const disagree = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "en",
        category: "POOL RIDE",
        initialPlace: 2,
        incoming: { id: "new", src: "/new" },
        stack: [{ id: "a", src: "/a" }, { id: "b", src: "/b" }, { id: "c", src: "/c" }],
        initialAnswers: { a: "neighbor", b: "neighbor" },
      }),
    );
    expect(disagree).toContain('data-testid="pairwise-disagree"');
    expect(disagree).toContain("Move it to 3rd and compare");
    expect(disagree).not.toMatch(/round cap|2 rounds|limite de 2/i);
  });
});

describe("pairwise answers on the ballot", () => {
  it("keeps a ballot with no pairs in the historical shape and adds pairs in canonical order", () => {
    const plain = canonicalBallotItem({ college: "PUBLIC", entry: "e1", place: 1 });
    expect(plain).toBe(canonicalize({ college: "PUBLIC", entry: "e1", place: 1 }));
    expect(plain).not.toContain("pairs");
    const withPairs = canonicalBallotItem({
      college: "PUBLIC",
      entry: "e1",
      place: 8,
      pairs: [
        { answer: "incoming", neighbor: "e8", slot: "below" },
        { answer: "neighbor", neighbor: "e7", slot: "above" },
      ],
    });
    expect(withPairs).toBe(
      canonicalize({
        college: "PUBLIC",
        entry: "e1",
        pairs: [
          { answer: "neighbor", neighbor: "e7", slot: "above" },
          { answer: "incoming", neighbor: "e8", slot: "below" },
        ],
        place: 8,
      }),
    );
    expect(acceptedPairs(JSON.parse(pairsField(stack, 8, { e7: "neighbor", e8: "incoming" })), "e7", "e8")).toEqual([
      { neighborEntryId: "e7", slot: "above", answer: "neighbor" },
      { neighborEntryId: "e8", slot: "below", answer: "incoming" },
    ]);
    expect(acceptedPairs([{ neighbor: "e7", slot: "above", answer: "incoming" }], "e7", null)).toBeNull();
    expect(acceptedPairs([], null, null)).toEqual([]);
    const round = { contest: { category: "OPEN", sex: "M", theme: "pool" }, isoWeek: 1, isoYear: 2026 };
    const opened = ballotsFromOpenings(
      [
        {
          judge: "kelly",
          commitment: "c",
          round,
          ballot: JSON.stringify({
            items: [{ college: "PUBLIC", entry: "a", pairs: [{ answer: "neighbor", neighbor: "b", slot: "above" }], place: 3 }],
            round,
          }),
        },
      ],
      new Set(["a"]),
      [],
    );
    expect(opened.get("a")).toEqual([{ judge: "kelly", college: "PUBLIC", place: 3 }]);
    const sql = readFileSync("lib/public-log/ballot-events.ts", "utf8");
    expect(sql).toContain("BallotPairAnswer");
    expect(sql).toContain(',"pairs":');
    expect(sql).toContain('{"college":"');
    expect(readFileSync("lib/judge-queue.ts", "utf8")).toContain("ballotPairAnswer.createMany");
    expect(readFileSync("app/actions/ballot.ts", "utf8")).toContain('formData.get("pairs")');
  });

  it("keeps the forbidden words off the new screens", () => {
    for (const file of [
      "components/desktop/JudgeQueue.tsx",
      "components/desktop/PairwiseStage.tsx",
      "components/desktop/JudgeClip.tsx",
      "lib/desktop-ux.ts",
      "lib/pair-answers.ts",
    ]) {
      const source = readFileSync(file, "utf8").toLowerCase();
      for (const word of FORBIDDEN) expect(source, file).not.toContain(word);
      expect(source, file).not.toMatch(/scalex\(\s*-1|rotatey\(180/);
    }
    expect(contextChips(9, 8, 7, "en").map((chip) => `${chip.label}:${chip.tone}`)).toEqual([
      "#6:dim",
      "#7:lit",
      "NEW:new",
      "#8:dim",
      "#9:dim",
    ]);
    expect(contextChips(9, 8, 8, "pt").find((chip) => chip.tone === "lit")?.label).toBe("#8");
  });
});
