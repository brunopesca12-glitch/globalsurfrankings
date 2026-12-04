import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { collegeSeat } from "@/lib/median";
import {
  accuracyLine,
  ballotProgressLine,
  canJudgeEntry,
  collegeVerdictsFromBallots,
  drawEntries,
  drawNeighborBatch,
  dutyStatusLine,
  finalPlaceFromCollegeVerdicts,
  contestKey,
  forbiddenContests,
  nextBoard,
  isPaidCollege,
  resolveCollege,
  resolveSeatedCollege,
  chamberAthleteIds,
  chamberCutoff,
} from "@/lib/tribunal";

const none = { seatedLegends: false, seatedProfessionals: false, chamber: false, ranked: false };

describe("one college", () => {
  it("seats Legends ahead of Professionals, then Chamber, Ranked, and Public", () => {
    expect(resolveCollege({ role: "ATHLETE", ...none, seatedLegends: true, seatedProfessionals: true, chamber: true, ranked: true })).toBe("LEGENDS");
    expect(resolveCollege({ role: "ATHLETE", ...none, seatedProfessionals: true, chamber: true, ranked: true })).toBe("PROFESSIONALS");
    expect(resolveCollege({ role: "ATHLETE", ...none, chamber: true, ranked: true })).toBe("CHAMBER");
    expect(resolveCollege({ role: "ATHLETE", ...none, ranked: true })).toBe("RANKED");
    expect(resolveCollege({ role: "ATHLETE", ...none })).toBe("PUBLIC");
  });

  it("leaves the desk unseated unless the desk puts them in Legends or Professionals", () => {
    expect(resolveCollege({ role: "ADMIN", ...none })).toBeNull();
    expect(resolveCollege({ role: "ADMIN", ...none, seatedLegends: true })).toBe("LEGENDS");
  });

  it("seats a minor in Legends or Professionals from a seat or an invite", () => {
    expect(resolveCollege({ role: "ATHLETE", ...none, seatedLegends: true, chamber: true, ranked: true, minor: true })).toBe("LEGENDS");
    expect(resolveCollege({ role: "ATHLETE", ...none, seatedProfessionals: true, ranked: true, minor: true })).toBe("PROFESSIONALS");
    expect(resolveCollege({ role: "ATHLETE", ...none, override: "LEGENDS", minor: true })).toBe("LEGENDS");
    expect(resolveCollege({ role: "ATHLETE", ...none, override: "PROFESSIONALS", minor: true })).toBe("PROFESSIONALS");
    expect(
      resolveSeatedCollege({
        role: "ATHLETE",
        seats: [{ college: "LEGENDS" }],
        athleteId: "minor-1",
        chamberAthleteIds: new Set(),
        enteredAthleteIds: new Set(["minor-1"]),
        minor: true,
      }),
    ).toBe("LEGENDS");
    expect(
      resolveSeatedCollege({
        role: "ATHLETE",
        seats: [{ college: "PROFESSIONALS" }],
        athleteId: "minor-1",
        chamberAthleteIds: new Set(),
        enteredAthleteIds: new Set(["minor-1"]),
        minor: true,
      }),
    ).toBe("PROFESSIONALS");
    expect(isPaidCollege("LEGENDS")).toBe(true);
    expect(isPaidCollege("PROFESSIONALS")).toBe(true);
    expect(isPaidCollege("CHAMBER")).toBe(false);
    expect(isPaidCollege("RANKED")).toBe(false);
    expect(isPaidCollege("PUBLIC")).toBe(false);
    expect(readFileSync("app/actions/invite.ts", "utf8")).not.toContain("isPaidCollege");
  });
});

describe("season contest block", () => {
  const tube = "theme-tube";
  const air = "theme-air";
  const slots = new Map([
    [
      "joao",
      [
        { themeId: tube, category: "OPEN", sex: "M" },
      ],
    ],
  ]);

  it("blocks only the modality and division entered this season", () => {
    const forbidden = forbiddenContests("joao", slots);
    const same = contestKey({ themeId: tube, category: "OPEN", sex: "M" });
    const otherDivision = contestKey({ themeId: tube, category: "MASTERS_40", sex: "M" });
    const otherModality = contestKey({ themeId: air, category: "OPEN", sex: "M" });
    expect(forbidden.has(same)).toBe(true);
    expect(forbidden.has(otherDivision)).toBe(false);
    expect(forbidden.has(otherModality)).toBe(false);
    expect(canJudgeEntry({ judgeAthleteId: "joao", entryAthleteId: "joao", contest: otherModality, forbidden })).toBe(
      false,
    );
    expect(canJudgeEntry({ judgeAthleteId: "joao", entryAthleteId: "marina", contest: otherDivision, forbidden })).toBe(
      true,
    );
    expect(canJudgeEntry({ judgeAthleteId: "joao", entryAthleteId: "marina", contest: same, forbidden })).toBe(false);
    expect(forbiddenContests("solo", new Map()).size).toBe(0);
  });
});

describe("chamber", () => {
  it("takes the top 20 percent, rounded up, and at least one", () => {
    expect(chamberCutoff(0)).toBe(0);
    expect(chamberCutoff(1)).toBe(1);
    expect(chamberCutoff(2)).toBe(1);
    expect(chamberCutoff(6)).toBe(2);
    const table = Array.from({ length: 6 }, (_, index) => ({
      athleteId: `a${index}`,
      points: 10 - index,
    }));
    const ids = chamberAthleteIds([table]);
    expect(ids).toEqual(["a0", "a1"]);
    expect(chamberAthleteIds([[{ athleteId: "only", points: 1 }]])).toEqual(["only"]);
  });
});

describe("duty copy", () => {
  it("uses the two status lines", () => {
    expect(dutyStatusLine(0)).toBe("3 of 3 — your wave is in");
    expect(dutyStatusLine(1)).toBe("2 of 3");
    expect(ballotProgressLine(3, 8)).toBe("3 of 8 ballots this week");
    expect(accuracyLine(null)).toBe("Your accuracy appears after Monday publishes a verdict you voted on.");
    expect(accuracyLine({ mean: 1.4, verdicts: 6 })).toBe(
      "Your accuracy: mean deviation 1.4 places across 6 published verdicts.",
    );
  });
});

describe("blind draw", () => {
  it("prefers the waves a college has judged least", () => {
    const drawn = drawEntries(
      [
        { id: "busy", collegeBallots: 4 },
        { id: "fresh-b", collegeBallots: 0 },
        { id: "fresh-a", collegeBallots: 0 },
      ],
      2,
      () => 0,
    );
    expect(drawn.map((item) => item.id)).toEqual(["fresh-a", "fresh-b"]);
  });
});

describe("monday median", () => {
  it("uses every ballot and inserts the earlier wave in front of a tie", () => {
    expect(collegeSeat("PUBLIC", [1, 2])).toBe(2);
    expect(collegeSeat("CHAMBER", [2, 2, 5])).toBe(2);
    const verdicts = collegeVerdictsFromBallots([
      { college: "CHAMBER", place: 1 },
      { college: "CHAMBER", place: 1 },
      { college: "CHAMBER", place: 2 },
      { college: "RANKED", place: 8 },
    ]);
    expect(verdicts.find((verdict) => verdict.college === "CHAMBER")?.place).toBe(1);
    expect(verdicts.find((verdict) => verdict.college === "RANKED")?.place).toBe(8);
    expect(finalPlaceFromCollegeVerdicts(verdicts)).toBe(8);
    const seats = [
      { college: "PUBLIC" as const, place: 1 },
      { college: "LEGENDS" as const, place: 1 },
    ];
    expect(
      nextBoard(
        ["x", "y"],
        [
          { id: "A", place: 1, createdAt: 2, seats },
          { id: "B", place: 1, createdAt: 1, seats },
        ],
      ),
    ).toEqual(["B", "A", "x", "y"]);
  });
});

describe("unlock waves share one list", () => {
  const wave = (id: string, edition: string) => ({ id, collegeBallots: 0, edition });

  it("draws the three unlock waves from the list this judge already started", () => {
    const waves = [
      wave("tube-1", "tube:OPEN:M"),
      wave("tube-2", "tube:OPEN:M"),
      wave("tube-3", "tube:OPEN:M"),
      wave("air-1", "air:OPEN:M"),
      wave("air-2", "air:OPEN:M"),
      wave("air-3", "air:OPEN:M"),
      wave("air-4", "air:OPEN:M"),
    ];
    const drawn = drawNeighborBatch(waves, 8, () => 0, ["tube:OPEN:M"], 3);
    expect(drawn.slice(0, 3).map((item) => item.edition)).toEqual(["tube:OPEN:M", "tube:OPEN:M", "tube:OPEN:M"]);
    expect(drawn).toHaveLength(7);
  });

  it("anchors the first wave and keeps the next two in that edition", () => {
    const waves = [
      wave("air-1", "air:OPEN:W"),
      wave("tube-1", "tube:OPEN:M"),
      wave("tube-2", "tube:OPEN:M"),
      wave("tube-3", "tube:OPEN:M"),
      wave("pool-1", "pool:OPEN:M"),
    ];
    const drawn = drawNeighborBatch(waves, 3, () => 0, [], 3);
    expect(new Set(drawn.map((item) => item.edition)).size).toBe(1);
    expect(drawn).toHaveLength(3);
    expect(drawn[0]!.edition).toBe("tube:OPEN:M");
  });

  it("fills the rest of the cap when the chosen edition has fewer than three waves", () => {
    const waves = [wave("only", "tube:OPEN:M"), wave("air-1", "air:OPEN:W"), wave("pool-1", "pool:OPEN:M")];
    const drawn = drawNeighborBatch(waves, 3, () => 0, ["tube:OPEN:M"], 3);
    expect(drawn[0]!.id).toBe("only");
    expect(drawn).toHaveLength(3);
    expect(drawn.slice(1).every((item) => item.edition !== "tube:OPEN:M")).toBe(true);
  });

  it("still stops at the weekly cap", () => {
    const waves = Array.from({ length: 12 }, (_, index) => wave(`w${index}`, "tube:OPEN:M"));
    expect(drawNeighborBatch(waves, 8, () => 0, ["tube:OPEN:M"], 3)).toHaveLength(8);
  });
});
