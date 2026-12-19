import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pickPracticeClips, practiceEditionKey } from "@/lib/showcase-pool";
import { drawNeighborBatch } from "@/lib/tribunal";

function row(id: string, category: string, sex: string, day: number) {
  return { id, category, sex, createdAt: new Date(`2026-12-${String(day).padStart(2, "0")}T12:00:00.000Z`) };
}

describe("practice clips stay in one division", () => {
  it("prefers Men's Open when that division has three enveloped waves", () => {
    const picked = pickPracticeClips(
      [
        row("open-1", "OPEN", "M", 17),
        row("open-2", "OPEN", "M", 12),
        row("masters", "MASTERS_40", "M", 16),
        row("open-3", "OPEN", "M", 8),
      ],
      3,
    );
    expect(picked.map((item) => item.id)).toEqual(["open-1", "open-2", "open-3"]);
    expect(new Set(picked.map(practiceEditionKey))).toEqual(new Set(["OPEN:M"]));
  });

  it("never mixes Men's Open with Men's Masters 40+", () => {
    const picked = pickPracticeClips(
      [
        row("open-1", "OPEN", "M", 17),
        row("masters-1", "MASTERS_40", "M", 16),
        row("open-2", "OPEN", "M", 12),
        row("masters-2", "MASTERS_40", "M", 11),
        row("masters-3", "MASTERS_40", "M", 10),
      ],
      3,
    );
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map(practiceEditionKey)).size).toBe(1);
    expect(picked.every((item) => item.category === "MASTERS_40" && item.sex === "M")).toBe(true);
  });

  it("returns nothing when no single division has three waves", () => {
    expect(
      pickPracticeClips(
        [row("open-1", "OPEN", "M", 17), row("open-2", "OPEN", "M", 12), row("masters", "MASTERS_40", "M", 10)],
        3,
      ),
    ).toEqual([]);
  });
});

describe("judge queue never mixes divisions", () => {
  it("draws every wave from one edition", () => {
    const drawn = drawNeighborBatch(
      [
        { id: "o1", collegeBallots: 0, edition: "pool:OPEN:M" },
        { id: "m1", collegeBallots: 0, edition: "pool:MASTERS_40:M" },
        { id: "o2", collegeBallots: 0, edition: "pool:OPEN:M" },
        { id: "o3", collegeBallots: 0, edition: "pool:OPEN:M" },
        { id: "m2", collegeBallots: 0, edition: "pool:MASTERS_40:M" },
      ],
      3,
      () => 0.1,
    );
    expect(drawn.length).toBeGreaterThan(0);
    expect(new Set(drawn.map((item) => item.edition)).size).toBe(1);
  });

  it("loads the judge stack from the same theme, category, and sex as the open wave", () => {
    const source = readFileSync("lib/judge-queue.ts", "utf8");
    const stack = source.slice(source.indexOf("export async function loadJudgeStack"));
    expect(stack).toContain("themeId: ballot.entry.themeId");
    expect(stack).toContain("category: ballot.entry.category");
    expect(stack).toContain("sex: ballot.entry.sex");
    const rank = source.slice(source.indexOf("export async function loadRankSession"));
    expect(rank).toContain("category: anchor.entry.category");
    expect(rank).toContain("sex: anchor.entry.sex");
  });
});
