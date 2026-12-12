import { contestKeyOf, type AggregationInput, type OpenedBallot } from "@/lib/public-log/aggregation";

const contest = { theme: "pool-ride-theme", category: "OPEN", sex: "M" };
export const key = contestKeyOf(contest);
function split(pub: number[], ranked: number[]): OpenedBallot[] {
  return [
    ...pub.map((place, i) => ({ judge: `p${i}`, college: "PUBLIC" as const, place })),
    ...ranked.map((place, i) => ({ judge: `r${i}`, college: "RANKED" as const, place })),
  ];
}
const week5 = { isoYear: 2044, isoWeek: 5, dutyHeld: false, contest };
export const goldenInput: AggregationInput = {
  asOfMs: Date.parse("2044-02-08T15:00:00.000Z"),
  quorum: 7,
  boardsBefore: { [key]: [{ entry: "p1", place: 1 }, { entry: "p2", place: 2 }, { entry: "p4", place: 4 }] },
  waves: [
    { ...week5, id: "e1", submittedAtMs: 1, ballots: split([1, 1, 2, 2], [1, 2, 1, 1]) },
    { ...week5, id: "e2", submittedAtMs: 2, ballots: split([2, 2, 2, 2], [3, 3, 3, 3]) },
    { ...week5, id: "e3", submittedAtMs: 3, ballots: split([3, 3, 3, 3], [2, 2, 2, 2]) },
    { ...week5, id: "e4", submittedAtMs: 4, ballots: split([1, 1, 1, 1], [1]) },
    { ...week5, id: "e5", submittedAtMs: 5, dutyHeld: true, ballots: split([1, 1, 1, 1], [1, 1, 1, 1]) },
    { ...week5, id: "e6", submittedAtMs: 6, ballots: [] },
    { ...week5, id: "e7", isoWeek: 7, submittedAtMs: 7, ballots: split([1, 1, 1, 1], [1, 1, 1, 1]) },
  ],
};

