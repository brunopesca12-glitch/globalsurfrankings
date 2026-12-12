/**
 * Pacote nº 4, instr. 5: the result comes out of the log, by public code.
 *
 * WHAT THE CODE DOES TODAY (documented, not changed). Source: lib/verdict.ts `runMondayVerdict` at
 * staging 1cb2d4b (lines 24-158 before this change), with lib/tribunal.ts, lib/median.ts, lib/receipt.ts:
 *  1. Candidates: every entry with status SUBMITTED and no placement, oldest first (verdict.ts:30-34).
 *  2. Ballots: SEALED ballots of those entries with place >= 1 (verdict.ts:44-47). A ballot cast by the
 *     entry's own athlete is ignored (verdict.ts:52-53).
 *  3. Per entry: skipped (not counted) while its judging week has not closed, Sunday 23:59:59.999 UTC−03
 *     (verdict.ts:78; iso-week.ts:91-97). Held when the athlete's weekly judging duty is not done
 *     (verdict.ts:79-82; entry-hold.ts:396).
 *  4. College seat = ordinal median of that college's places; even count takes the worse of the two
 *     central places (median.ts:12-19; tribunal.ts:295-304). Wave place = the same median over the
 *     colleges that returned a seat, colleges equal weight (median.ts:35-42; tribunal.ts:306-308).
 *     No seat at all: held (verdict.ts:84-88).
 *  5. Quorum: fewer than GSR_VERDICT_QUORUM (default 7) distinct judges: held, the wave rolls over
 *     (verdict.ts:89-94; receipt.ts:5,10-12,54-67).
 *  6. Per contest (theme, category, sex), the ready waves are inserted worst first, so the better one
 *     ends in front; the order is strict: place, then drop Public, Ranked, Chamber, Professionals on a
 *     tie, then earlier submission, then id (tribunal.ts:318-326; median.ts:59-77). Each insert lands at
 *     min(max(place, 1), number of rows on the board + 1); every row at that place or below moves down
 *     by one (verdict.ts:131-134,186-197). Places are stored numbers, so a board with a hole (a row
 *     removed by an account erasure) keeps its hole; `insertAtPlace` mirrors that exactly.
 *
 * This module is that procedure as a pure function: integers only, no clock, no database, no
 * randomness, no locale. lib/verdict.ts now calls `decideWaves` from here, so the published board and
 * the log replay run the same code. Any change of behaviour must bump AGGREGATION_VERSION
 * (tests/public-log-aggregation.test.ts pins the source hash and a golden output).
 *
 * Art. 14 (five colleges) is still incomplete in the Constitution (magenta note). Level C assumption,
 * declared: the five colleges, their tie-break hierarchy and "no minimum ballots per college" are taken
 * exactly as the code applies them today (median.ts:1-5, tribunal.ts:19); college composition is an
 * input recorded per opened ballot, not decided here.
 */
import { canonicalize } from "@/lib/public-log/jcs";
import { sha256HexOf } from "@/lib/public-log/hash";
import { judgingHasClosed } from "@/lib/iso-week";
import { quorumCount } from "@/lib/receipt";
import { COLLEGES, type College } from "@/lib/median";
import {
  collegeVerdictsFromBallots,
  finalPlaceFromCollegeVerdicts,
  verdictInsertionOrder,
  type ProposedVerdict,
} from "@/lib/tribunal";

export const AGGREGATION_VERSION = "gsr-aggregation/1";

export type Contest = { theme: string; category: string; sex: string };

export function contestKeyOf(contest: Contest): string {
  return `${contest.theme}:${contest.category}:${contest.sex}`;
}

export type OpenedBallot = {
  /** Opaque judge key, distinct per judge within one wave. Never an account id in the log. */
  judge: string;
  college: College;
  place: number;
};

export type AggregationWave = {
  id: string;
  contest: Contest;
  submittedAtMs: number;
  isoYear: number;
  isoWeek: number;
  /** Operator-attested in Season 1 (Pacote nº 4 lines 32-33): the weekly duty is not done. */
  dutyHeld: boolean;
  /** Own-athlete ballots already removed. */
  ballots: OpenedBallot[];
};

export type WaveOutcome = "not_closed" | "held_duty" | "held_no_place" | "held_quorum" | "ready";

export type CollegeVerdict = { college: College; place: number | null; ballots: number };

export type WaveDecision = {
  id: string;
  outcome: WaveOutcome;
  place: number | null;
  verdicts: CollegeVerdict[];
};

function assertInteger(value: number, what: string) {
  if (!Number.isSafeInteger(value)) throw new Error(`${what} must be an integer`);
}

/** Steps 3-5. One decision per wave, in input order. */
export function decideWaves(input: { asOfMs: number; quorum: number; waves: readonly AggregationWave[] }): WaveDecision[] {
  assertInteger(input.asOfMs, "asOfMs");
  assertInteger(input.quorum, "quorum");
  const asOf = new Date(input.asOfMs);
  return input.waves.map((wave) => {
    if (!judgingHasClosed(wave.isoYear, wave.isoWeek, asOf)) return { id: wave.id, outcome: "not_closed", place: null, verdicts: [] };
    if (wave.dutyHeld) return { id: wave.id, outcome: "held_duty", place: null, verdicts: [] };
    for (const ballot of wave.ballots) assertInteger(ballot.place, "place");
    const verdicts = collegeVerdictsFromBallots(wave.ballots.map((ballot) => ({ college: ballot.college, place: ballot.place })));
    const place = finalPlaceFromCollegeVerdicts(verdicts);
    if (place == null) return { id: wave.id, outcome: "held_no_place", place: null, verdicts };
    const judges = wave.ballots.map((ballot) => ({ userId: ballot.judge }));
    if (quorumCount(judges) < input.quorum) return { id: wave.id, outcome: "held_quorum", place, verdicts };
    return { id: wave.id, outcome: "ready", place, verdicts };
  });
}

/** Step 6 for one contest: the ready waves in the order they are inserted (worst first). */
export function insertionOrder(
  ready: readonly { id: string; place: number; submittedAtMs: number; verdicts: readonly CollegeVerdict[] }[],
): ProposedVerdict[] {
  return verdictInsertionOrder(
    ready.map((wave) => ({
      id: wave.id,
      place: wave.place,
      createdAt: wave.submittedAtMs,
      seats: wave.verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place })),
    })),
  );
}

export type BoardRow = { entry: string; place: number };

export type AggregationInput = {
  asOfMs: number;
  quorum: number;
  waves: AggregationWave[];
  /** Board rows before this run, for every contest a ready wave lands on. */
  boardsBefore: Record<string, BoardRow[]>;
};

export type AggregationOutput = {
  version: typeof AGGREGATION_VERSION;
  boardsAfter: Record<string, BoardRow[]>;
  placed: { entry: string; contest: string; place: number; verdicts: CollegeVerdict[] }[];
  held: { entry: string; reason: Exclude<WaveOutcome, "ready" | "not_closed"> }[];
};

function byString(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Mirror of verdict.ts `insertAt`: clamp to rows + 1, shift every row at or below that place, insert. */
export function insertAtPlace(board: readonly BoardRow[], entry: string, requested: number): BoardRow[] {
  const place = Math.min(Math.max(requested, 1), board.length + 1);
  const next = board.map((row) => (row.place >= place ? { entry: row.entry, place: row.place + 1 } : { ...row }));
  next.push({ entry, place });
  return next.sort((a, b) => a.place - b.place || byString(a.entry, b.entry));
}

/** The whole run, pure. Same input, same bytes, on any machine. */
export function aggregate(input: AggregationInput): AggregationOutput {
  const decisions = decideWaves(input);
  const waves = new Map(input.waves.map((wave) => [wave.id, wave]));
  const groups = new Map<string, { id: string; place: number; submittedAtMs: number; verdicts: CollegeVerdict[] }[]>();
  const held: AggregationOutput["held"] = [];
  for (const decision of decisions) {
    if (decision.outcome === "not_closed") continue;
    if (decision.outcome !== "ready") {
      held.push({ entry: decision.id, reason: decision.outcome });
      continue;
    }
    const wave = waves.get(decision.id)!;
    const key = contestKeyOf(wave.contest);
    const list = groups.get(key) ?? [];
    list.push({ id: wave.id, place: decision.place!, submittedAtMs: wave.submittedAtMs, verdicts: decision.verdicts });
    groups.set(key, list);
  }
  const boardsAfter: Record<string, BoardRow[]> = {};
  const placed: AggregationOutput["placed"] = [];
  for (const key of [...groups.keys()].sort(byString)) {
    const ready = groups.get(key)!;
    const order = insertionOrder(ready);
    let board = [...(input.boardsBefore[key] ?? [])].sort((a, b) => a.place - b.place || byString(a.entry, b.entry));
    for (const wave of order) board = insertAtPlace(board, wave.id, wave.place);
    boardsAfter[key] = board;
    for (const wave of order) {
      const source = ready.find((item) => item.id === wave.id)!;
      placed.push({ entry: wave.id, contest: key, place: wave.place, verdicts: source.verdicts });
    }
  }
  held.sort((a, b) => byString(a.entry, b.entry));
  return { version: AGGREGATION_VERSION, boardsAfter, placed, held };
}

export function canonicalOutput(output: AggregationOutput): string {
  return canonicalize(output, { integersOnly: true });
}

export function outputSha256(output: AggregationOutput): string {
  return sha256HexOf(canonicalOutput(output));
}

export { COLLEGES };
