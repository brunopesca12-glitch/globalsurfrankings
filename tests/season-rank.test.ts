import { describe, expect, it } from "vitest";
import { placementPoints } from "@/lib/points";
import { SEASON_COUNTING_WEEKS, seasonRankingTotals } from "@/lib/season-rank";

function week(athleteId: string, isoWeek: number, points: number, isoYear = 2027) {
  return { athleteId, isoYear, isoWeek, points };
}

describe("best ten weekly scores", () => {
  it("sums every week when an athlete has fewer than ten", () => {
    const totals = seasonRankingTotals([
      week("ada", 1, 50),
      week("ada", 2, 40),
      week("bea", 1, 10),
    ]);
    expect(totals.get("ada")).toEqual({ points: 90, results: 2 });
    expect(totals.get("bea")).toEqual({ points: 10, results: 1 });
    expect(SEASON_COUNTING_WEEKS).toBe(10);
  });

  it("drops the lowest weeks once an athlete has more than ten", () => {
    const rows = Array.from({ length: 12 }, (_, index) => week("ada", index + 1, 12 - index));
    const totals = seasonRankingTotals(rows);
    expect(totals.get("ada")).toEqual({ points: 75, results: 10 });
  });

  it("adds two results in the same modality and ISO week into one weekly score", () => {
    const rows = [
      { athleteId: "ada", isoYear: 2027, isoWeek: 1, points: 10, modalityKey: "best-tube" },
      { athleteId: "ada", isoYear: 2027, isoWeek: 1, points: 3, modalityKey: "best-tube" },
    ];
    expect(seasonRankingTotals(rows).get("ada")).toEqual({ points: 13, results: 2 });
  });

  it("keeps another modality in the same ISO week as its own weekly score", () => {
    const rows = [
      { athleteId: "ada", isoYear: 2027, isoWeek: 1, points: 10, modalityKey: "best-tube" },
      { athleteId: "ada", isoYear: 2027, isoWeek: 1, points: 3, modalityKey: "best-aerial" },
      ...Array.from({ length: 10 }, (_, index) => ({
        athleteId: "ada",
        isoYear: 2027,
        isoWeek: index + 2,
        points: 10,
        modalityKey: "best-tube",
      })),
    ];
    expect(seasonRankingTotals(rows).get("ada")).toEqual({ points: 100, results: 10 });
  });

  it("adds two results in the same ISO week into one weekly score when no modality is set", () => {
    const rows = [
      week("ada", 1, 10),
      week("ada", 1, 3),
      ...Array.from({ length: 10 }, (_, index) => week("ada", index + 2, 10)),
    ];
    const totals = seasonRankingTotals(rows);
    expect(totals.get("ada")).toEqual({ points: 103, results: 11 });
  });

  it("keeps the per-result points curve and only caps the season sum", () => {
    const rows = Array.from({ length: 11 }, (_, index) =>
      week("ada", index + 1, placementPoints(1, 100)),
    );
    expect(placementPoints(1, 100)).toBe(1_000);
    expect(seasonRankingTotals(rows).get("ada")?.points).toBe(10_000);
  });

  it("rounds the counted weeks to hundredths", () => {
    const totals = seasonRankingTotals([
      week("ada", 1, 1.01),
      week("ada", 1, 1.02),
      week("ada", 2, 0.01),
    ]);
    expect(totals.get("ada")).toEqual({ points: 2.04, results: 3 });
  });
});
