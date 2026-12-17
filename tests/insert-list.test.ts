import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InsertDemo } from "@/components/InsertDemo";
import { emptyQueueCopy, insertionConfirmReady, insertionWatchPairs, listDutyCounter } from "@/lib/insert-list";
import { stackAfterInsert } from "@/lib/stack";

const BANNED = /pairwise|\bduel\b|A\/B|A vs B/i;

describe("list insertion", () => {
  it("inserts one wave and shifts the worse ones down", () => {
    expect(stackAfterInsert(["better", "mid", "worse"], "new", 2)).toEqual(["better", "new", "mid", "worse"]);
    expect(stackAfterInsert(["only"], "new", 1)).toEqual(["new", "only"]);
    expect(stackAfterInsert(["only"], "new", 2)).toEqual(["only", "new"]);
    expect(stackAfterInsert([], "new", 1)).toEqual(["new"]);
    expect(stackAfterInsert(["a", "b"], "new", 4)).toBeNull();
  });

  it("asks for the new wave and only the neighbors that exist", () => {
    const sealed = [
      { ballotId: "b1", entryId: "better" },
      { ballotId: "b2", entryId: "mid" },
      { ballotId: "b3", entryId: "worse" },
    ];
    const incoming = { ballotId: "open", entryId: "new" };
    expect(insertionWatchPairs(incoming, sealed, 2)).toEqual([
      incoming,
      { ballotId: "b1", entryId: "better" },
      { ballotId: "b2", entryId: "mid" },
    ]);
    expect(insertionWatchPairs(incoming, sealed, 1)).toEqual([incoming, { ballotId: "b1", entryId: "better" }]);
    expect(insertionWatchPairs(incoming, sealed, 4)).toEqual([incoming, { ballotId: "b3", entryId: "worse" }]);
    expect(insertionWatchPairs(incoming, [], 1)).toEqual([incoming]);
    expect(insertionWatchPairs(incoming, sealed, 5)).toBeNull();
  });

  it("keeps confirm closed until the new wave and both neighbors have been rewatched", () => {
    const middle = { stackLength: 3, place: 2, watchedNew: true, watchedAbove: false, watchedBelow: false };
    expect(insertionConfirmReady(middle)).toBe(false);
    expect(insertionConfirmReady({ ...middle, watchedAbove: true })).toBe(false);
    expect(insertionConfirmReady({ ...middle, watchedAbove: true, watchedBelow: true })).toBe(true);
    expect(insertionConfirmReady({ ...middle, watchedNew: false, watchedAbove: true, watchedBelow: true })).toBe(false);
    expect(
      insertionConfirmReady({ stackLength: 2, place: 1, watchedNew: true, watchedAbove: false, watchedBelow: true }),
    ).toBe(true);
    expect(
      insertionConfirmReady({ stackLength: 2, place: 3, watchedNew: true, watchedAbove: true, watchedBelow: false }),
    ).toBe(true);
    expect(
      insertionConfirmReady({ stackLength: 0, place: 1, watchedNew: true, watchedAbove: false, watchedBelow: false }),
    ).toBe(true);
    expect(
      insertionConfirmReady({ stackLength: 0, place: 1, watchedNew: false, watchedAbove: false, watchedBelow: false }),
    ).toBe(false);
  });

  it("counts 1 of 3, 2 of 3, and 3 of 3 — your wave is in", () => {
    expect(listDutyCounter(2, true, "en")).toBe("1 of 3");
    expect(listDutyCounter(1, true, "en")).toBe("2 of 3");
    expect(listDutyCounter(0, true, "en")).toBe("3 of 3 — your wave is in");
    expect(listDutyCounter(3, true, "en")).toBe("0 of 3");
    expect(listDutyCounter(0, false, "en")).toBe("0 of 3");
    expect(listDutyCounter(2, true, "pt")).toBe("1 de 3");
    expect(listDutyCounter(1, true, "pt")).toBe("2 de 3");
    expect(listDutyCounter(0, true, "pt")).toBe("3 de 3 — sua onda entrou");
    expect(listDutyCounter(0, false, "pt")).toBe("0 de 3");
  });

  it("explains an empty list in English and Portuguese, always in UTC−03", () => {
    const en = emptyQueueCopy("en");
    const pt = emptyQueueCopy("pt");
    expect(en.action).toBe("Submit my wave");
    expect(pt.action).toBe("Enviar minha onda");
    expect(en.why.length).toBeGreaterThan(0);
    expect(pt.why.length).toBeGreaterThan(0);
    for (const copy of [en, pt]) {
      expect(copy.when).toContain("UTC−03");
      expect(copy.when).not.toContain("UTC-03");
      expect(copy.when.match(/UTC−03/g)?.length).toBeGreaterThanOrEqual(3);
    }
    expect(en.when).toContain("Monday at 00:00 UTC−03");
    expect(en.when).toContain("Sunday at 23:59 UTC−03");
    expect(pt.when).toContain("segunda às 00:00 UTC−03");
    expect(pt.when).toContain("domingo às 23:59 UTC−03");
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("emptyQueueCopy");
    expect(page).toContain('keepPtPath("/enter", locale)');
    expect(page).toContain("sealed: queue.sealed");
    expect(page).not.toContain("nothingAssigned");
    expect(page).not.toContain("Nothing assigned");
  });

  it("routes /judge to the list and keeps the duel component off routes and links", () => {
    const judge = readFileSync("app/judge/page.tsx", "utf8");
    const ballot = readFileSync("app/judge/ballot/page.tsx", "utf8");
    const home = readFileSync("app/page.tsx", "utf8");
    const pt = readFileSync("app/pt/page.tsx", "utf8");
    expect(judge).toContain("JudgeDesk");
    expect(judge).not.toMatch(/pairwise/i);
    expect(readFileSync("lib/judge-home-redirect.ts", "utf8")).toContain('"/judge/ballot"');
    expect(judge).not.toContain("DuelStage");
    expect(ballot).toContain("PlaceBoard");
    expect(ballot).not.toContain("RankSet");
    expect(ballot).not.toContain("DuelStage");
    expect(home).not.toContain("DuelStage");
    expect(pt).not.toContain("DuelStage");
    const place = readFileSync("lib/judge-queue.ts", "utf8");
    const body = place.slice(place.indexOf("export async function placeOnStack"), place.indexOf("export function canReverseSeal"));
    expect(body).toContain("insertionWatchPairs");
    expect(body).toContain("stackAfterInsert");
    expect(body).not.toContain("probeInsertion");
  });

  it("gives no screen a path to the pair stage or applyBallotComparison", () => {
    const banned = /DuelStage|BallotDesk|voteLive|castComparison|applyBallotComparison/;
    const skip = new Set(["components/DuelStage.tsx", "components/BallotDesk.tsx"]);
    const files: string[] = [];
    function walk(dir: string) {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          walk(path);
          continue;
        }
        if (path.endsWith(".tsx")) files.push(path);
      }
    }
    walk("app");
    walk("components");
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      if (skip.has(file)) continue;
      expect(readFileSync(file, "utf8"), file).not.toMatch(banned);
    }
  });

  it("shows the list, the current clips, and no pairwise wording", () => {
    const files = [
      "components/PlaceBoard.tsx",
      "components/InsertDemo.tsx",
      "components/RewatchSequence.tsx",
      "app/judge/page.tsx",
      "app/judge/ballot/page.tsx",
      "app/judge/welcome/page.tsx",
      "app/page.tsx",
      "app/pt/page.tsx",
      "lib/insert-list.ts",
    ];
    for (const file of files) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(BANNED);
    }
    const en = renderToStaticMarkup(createElement(InsertDemo, { locale: "en" }));
    const ptDemo = renderToStaticMarkup(createElement(InsertDemo, { locale: "pt" }));
    expect(en).toContain("0 of 3");
    expect(en).toContain("Place a wave in the list.");
    expect(en).toContain("Place above this wave");
    expect(en).toContain("Place below this wave");
    expect(en).toContain("/demo-waves/ocean.mp4");
    expect(en).toContain("/demo-waves/sand.mp4");
    expect(en).toContain("/demo-waves/foam.mp4");
    expect(en).not.toMatch(BANNED);
    expect(ptDemo).toContain("0 de 3");
    expect(ptDemo).toContain("Coloque uma onda na lista.");
    expect(ptDemo).toContain("Coloque acima desta onda");
    expect(ptDemo).not.toMatch(BANNED);

    const source = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(source).toContain("{counter}");
    expect(source).toContain("t.placeAboveThis");
    expect(source).toContain("t.placeBelowThis");
    expect(source).toContain("disabled={!ready}");
    expect(source).toContain("insertionConfirmReady");
    expect(source).toContain("placeWave");
    expect(source).toContain("aboveTile || belowTile");
  });
});
