import { describe, expect, it } from "vitest";
import { PLACEMENT_POINTS } from "@/lib/constitution";
import { placementPoints, seasonPoints } from "@/lib/points";
import { chamberCutoff } from "@/lib/tribunal";

describe("Art. 19 weekly points", () => {
  it("pays 1st through 10th the fixed table, with no field-size scaling", () => {
    for (const entrants of [10, 50, 100, 400]) {
      for (let place = 1; place <= 10; place += 1) {
        expect(placementPoints(place, entrants)).toBe(PLACEMENT_POINTS[place - 1]);
      }
    }
    expect(placementPoints(1, 100)).toBe(1000);
    expect(placementPoints(1, 400)).toBe(1000);
    expect(placementPoints(2, 400)).toBe(571);
    expect(placementPoints(10, 400)).toBe(43);
  });

  it("pays 25 from 11th through the cutoff and 5 below it", () => {
    expect(chamberCutoff(100)).toBe(20);
    for (let place = 11; place <= 20; place += 1) {
      expect(placementPoints(place, 100)).toBe(25);
    }
    expect(placementPoints(21, 100)).toBe(5);
    expect(placementPoints(100, 100)).toBe(5);

    // Art. 19's example: 400 waves, cutoff exactly 80th.
    expect(chamberCutoff(400)).toBe(80);
    expect(placementPoints(11, 400)).toBe(25);
    expect(placementPoints(80, 400)).toBe(25);
    expect(placementPoints(81, 400)).toBe(5);
    expect(placementPoints(400, 400)).toBe(5);

    // ceil(0.2 × 51) = 11, so 11th is inside. floor would leave 11th below.
    expect(chamberCutoff(51)).toBe(11);
    expect(placementPoints(11, 51)).toBe(25);
    expect(placementPoints(12, 51)).toBe(5);
    expect(chamberCutoff(50)).toBe(10);
    expect(placementPoints(11, 50)).toBe(5);
  });

  it("scores small fields of 1, 5, 10 and 11", () => {
    expect(chamberCutoff(1)).toBe(1);
    expect(placementPoints(1, 1)).toBe(1000);

    expect(chamberCutoff(5)).toBe(1);
    expect([1, 2, 3, 4, 5].map((place) => placementPoints(place, 5))).toEqual([1000, 571, 393, 321, 250]);

    expect(chamberCutoff(10)).toBe(2);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((place) => placementPoints(place, 10))).toEqual([
      1000, 571, 393, 321, 250, 179, 125, 89, 64, 43,
    ]);

    // ceil(0.2 × 11) = 3. 11th is below that cutoff, so it scores 5, not 25.
    expect(chamberCutoff(11)).toBe(3);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((place) => placementPoints(place, 11))).toEqual([
      1000, 571, 393, 321, 250, 179, 125, 89, 64, 43,
    ]);
    expect(placementPoints(11, 11)).toBe(5);
  });

  it("rejects a place outside the field and sums a season across events", () => {
    expect(placementPoints(0, 10)).toBe(0);
    expect(placementPoints(11, 10)).toBe(0);
    expect(placementPoints(1, 0)).toBe(0);
    const totals = seasonPoints([
      { athleteId: "a", eventKey: "barrel", place: 1, entrants: 100 },
      { athleteId: "a", eventKey: "air", place: 2, entrants: 100 },
      { athleteId: "b", eventKey: "barrel", place: 2, entrants: 100 },
    ]);
    expect(totals.get("a")).toBe(1571);
    expect(totals.get("b")).toBe(571);
  });
});
