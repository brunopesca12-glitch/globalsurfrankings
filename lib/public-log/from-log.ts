import { aggregate, canonicalOutput, type AggregationInput, type BoardRow, type AggregationOutput, type AggregationWave, type Contest, type OpenedBallot } from "@/lib/public-log/aggregation";

/**
 * Instr. 5: rebuild a Monday run's input from the log alone (ballot openings, duty events and the
 * result's recorded boards), run the pure aggregation, compare with the published output byte for byte.
 * Working tables (Ballot, Placement, Entry...) are not read.
 */
export type LogRow = { tipo: string; conteudo: string };

type WaveMeta = { contest: Contest; submittedAtMs: number; round: { isoYear: number; isoWeek: number } };
type OpeningContent = { run: string; entry: string; wave: WaveMeta; ballots: OpenedBallot[] };
type DutyContent = { run: string; entry: string };
type ResultContent = {
  version: number;
  run: { id: string; isoYear: number; isoWeek: number };
  asOfMs: number;
  quorum: number;
  dutyHeld: { entry: string; wave: WaveMeta }[];
  boardsBefore: Record<string, BoardRow[]>;
  output: AggregationOutput;
};

export class LogReplayError extends Error {}

function wave(entry: string, meta: WaveMeta, dutyHeld: boolean, ballots: OpenedBallot[]): AggregationWave {
  return {
    id: entry,
    contest: meta.contest,
    submittedAtMs: meta.submittedAtMs,
    isoYear: meta.round.isoYear,
    isoWeek: meta.round.isoWeek,
    dutyHeld,
    ballots,
  };
}

export function resultOfRun(rows: readonly LogRow[], runId: string): ResultContent {
  const results = rows
    .filter((row) => row.tipo === "result")
    .map((row) => JSON.parse(row.conteudo) as ResultContent)
    .filter((content) => content.run.id === runId);
  if (results.length !== 1) throw new LogReplayError(`expected one result for run ${runId}, found ${results.length}`);
  return results[0]!;
}

export function inputFromLog(rows: readonly LogRow[], runId: string): AggregationInput {
  const result = resultOfRun(rows, runId);
  const openings = rows
    .filter((row) => row.tipo === "ballot_opening")
    .map((row) => JSON.parse(row.conteudo) as OpeningContent)
    .filter((content) => content.run === runId);
  const duty = new Set(
    rows
      .filter((row) => row.tipo === "judging_duty_fulfilled")
      .map((row) => JSON.parse(row.conteudo) as DutyContent)
      .filter((content) => content.run === runId)
      .map((content) => content.entry),
  );
  const waves: AggregationWave[] = [];
  for (const opening of openings) {
    if (!duty.has(opening.entry)) throw new LogReplayError(`entry ${opening.entry} opened without a judging_duty_fulfilled event`);
    waves.push(wave(opening.entry, opening.wave, false, opening.ballots));
  }
  for (const held of result.dutyHeld) waves.push(wave(held.entry, held.wave, true, []));
  return { asOfMs: result.asOfMs, quorum: result.quorum, waves, boardsBefore: result.boardsBefore };
}

/** Recompute one run from the log. `match` is a byte-for-byte comparison of the canonical outputs. */
export function replayRun(rows: readonly LogRow[], runId: string): { published: string; recomputed: string; match: boolean } {
  const published = canonicalOutput(resultOfRun(rows, runId).output);
  const recomputed = canonicalOutput(aggregate(inputFromLog(rows, runId)));
  return { published, recomputed, match: published === recomputed };
}
