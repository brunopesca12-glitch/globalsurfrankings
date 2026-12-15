import { describe, expect, it } from "vitest";
import { PARTICIPATION_POINTS, PLACEMENT_POINTS } from "@/lib/constitution";
import { placementPoints, seasonPoints } from "@/lib/points";

/** Art. 19. 1st through 22nd, then 5 from 23rd onward. */
const SCALE = [1000, 571, 393, 321, 250, 179, 125, 89, 64, 43, 37, 32, 27, 23, 20, 17, 15, 13, 11, 9, 8, 7] as const;

describe("Art. 19 weekly points", () => {
  it("pays 1st through 22nd the fixed table, with no field-size scaling", () => {
    expect(PLACEMENT_POINTS).toEqual(SCALE);
    for (const entrants of [22, 50, 100, 400]) {
      for (let place = 1; place <= 22; place += 1) {
        expect(placementPoints(place, entrants)).toBe(SCALE[place - 1]);
      }
    }
    expect(placementPoints(1, 100)).toBe(1000);
    expect(placementPoints(1, 400)).toBe(1000);
    expect(placementPoints(2, 400)).toBe(571);
    expect(placementPoints(10, 400)).toBe(43);
    expect(placementPoints(11, 400)).toBe(37);
    expect(placementPoints(22, 400)).toBe(7);
  });

  it("pays 5 from 23rd onward and does not use the 20% cutoff", () => {
    expect(PARTICIPATION_POINTS).toBe(5);
    // Art. 19's example: 400 waves. 11th scores 37, 22nd scores 7, 23rd through 400th score 5.
    expect(placementPoints(11, 400)).toBe(37);
    expect(placementPoints(22, 400)).toBe(7);
    expect(placementPoints(23, 400)).toBe(5);
    expect(placementPoints(80, 400)).toBe(5);
    expect(placementPoints(81, 400)).toBe(5);
    expect(placementPoints(400, 400)).toBe(5);

    for (let place = 11; place <= 22; place += 1) {
      expect(placementPoints(place, 100)).toBe(SCALE[place - 1]);
    }
    expect(placementPoints(23, 100)).toBe(5);
    expect(placementPoints(100, 100)).toBe(5);

    // A larger field no longer lifts 11th into a flat 25-point band.
    expect(placementPoints(11, 50)).toBe(37);
    expect(placementPoints(11, 51)).toBe(37);
    expect(placementPoints(22, 51)).toBe(7);
    expect(placementPoints(23, 51)).toBe(5);
  });

  it("scores small fields of 1, 5, 10, 11 and 22", () => {
    expect(placementPoints(1, 1)).toBe(1000);
    expect([1, 2, 3, 4, 5].map((place) => placementPoints(place, 5))).toEqual([1000, 571, 393, 321, 250]);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((place) => placementPoints(place, 10))).toEqual(SCALE.slice(0, 10));
    expect(placementPoints(11, 11)).toBe(37);
    expect(Array.from({ length: 22 }, (_, index) => placementPoints(index + 1, 22))).toEqual([...SCALE]);
    expect(placementPoints(23, 23)).toBe(5);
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
