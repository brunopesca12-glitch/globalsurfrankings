import { aggregate, canonicalOutput, type AggregationInput, type BoardRow, type AggregationOutput, type AggregationWave, type Contest } from "@/lib/public-log/aggregation";
import { commitmentOf } from "@/lib/public-log/ballot-events";
import { ballotsFromOpenings, type OpeningContent } from "@/lib/public-log/openings";

/**
 * Instr. 4 and 5: rebuild a Monday run's input from the log alone (ballot openings, duty events and the
 * result's recorded boards), run the pure aggregation, compare with the published output byte for byte.
 * Working tables (Ballot, BallotVersion, Placement, Entry...) are not read.
 */
export type LogRow = { tipo: string; conteudo: string };

type WaveMeta = { contest: Contest; submittedAtMs: number; round: { isoYear: number; isoWeek: number } };
type DutyContent = { run: string; entry: string; wave: WaveMeta };
type CommitmentContent = { action: string; commitment: string; count: number; replaces: string | null; round: OpeningContent["round"] };
export type ResultContent = {
  version: number;
  run: { id: string; isoYear: number; isoWeek: number };
  asOfMs: number;
  quorum: number;
  dutyHeld: { entry: string; wave: WaveMeta }[];
  excluded: { judge: string; entry: string }[];
  boardsBefore: Record<string, BoardRow[]>;
  output: AggregationOutput;
};

export class LogReplayError extends Error {}

function wave(entry: string, meta: WaveMeta, dutyHeld: boolean): AggregationWave {
  return {
    id: entry,
    contest: meta.contest,
    submittedAtMs: meta.submittedAtMs,
    isoYear: meta.round.isoYear,
    isoWeek: meta.round.isoWeek,
    dutyHeld,
    ballots: [],
  };
}

function resultIndex(rows: readonly LogRow[], runId: string): number {
  const found = rows.flatMap((row, index) =>
    row.tipo === "result" && (JSON.parse(row.conteudo) as ResultContent).run.id === runId ? [index] : [],
  );
  if (found.length !== 1) throw new LogReplayError(`expected one result for run ${runId}, found ${found.length}`);
  return found[0]!;
}

export function resultOfRun(rows: readonly LogRow[], runId: string): ResultContent {
  return JSON.parse(rows[resultIndex(rows, runId)]!.conteudo) as ResultContent;
}

export function inputFromLog(rows: readonly LogRow[], runId: string): AggregationInput {
  const at = resultIndex(rows, runId);
  const result = JSON.parse(rows[at]!.conteudo) as ResultContent;
  const before = rows.slice(0, at);
  const openings = before.filter((row) => row.tipo === "ballot_opening").map((row) => JSON.parse(row.conteudo) as OpeningContent);
  const waves: AggregationWave[] = before
    .filter((row) => row.tipo === "judging_duty_fulfilled")
    .map((row) => JSON.parse(row.conteudo) as DutyContent)
    .filter((content) => content.run === runId)
    .map((content) => wave(content.entry, content.wave, false));
  for (const held of result.dutyHeld) waves.push(wave(held.entry, held.wave, true));
  const ready = new Set(waves.filter((item) => !item.dutyHeld).map((item) => item.id));
  const byEntry = ballotsFromOpenings(openings, ready, result.excluded ?? []);
  for (const item of waves) item.ballots = item.dutyHeld ? [] : byEntry.get(item.id) ?? [];
  return { asOfMs: result.asOfMs, quorum: result.quorum, waves, boardsBefore: result.boardsBefore };
}

/** Recompute one run from the log. `match` is a byte-for-byte comparison of the canonical outputs. */
export function replayRun(rows: readonly LogRow[], runId: string): { published: string; recomputed: string; match: boolean } {
  const published = canonicalOutput(resultOfRun(rows, runId).output);
  const recomputed = canonicalOutput(aggregate(inputFromLog(rows, runId)));
  return { published, recomputed, match: published === recomputed };
}

/**
 * Instr. 4 PRONTO QUANDO: every opened ballot matches its commitment (SHA-256 of ballot ‖ salt), that
 * commitment was logged during the week as a ballot_commitment of the same round, and no later version
 * replaced it. Returns the first problem, or null.
 */
export function checkOpenings(rows: readonly LogRow[]): { index: number; reason: string } | null {
  const commitments = new Map<string, { index: number; round: string }>();
  const replaced = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (row.tipo === "ballot_commitment") {
      const content = JSON.parse(row.conteudo) as CommitmentContent;
      commitments.set(content.commitment, { index, round: JSON.stringify(content.round) });
      if (content.replaces) replaced.add(content.replaces);
    }
  }
  for (const [index, row] of rows.entries()) {
    if (row.tipo !== "ballot_opening") continue;
    const opening = JSON.parse(row.conteudo) as OpeningContent;
    if (commitmentOf(opening.ballot, opening.salt) !== opening.commitment) return { index, reason: "opened ballot does not match its commitment" };
    const logged = commitments.get(opening.commitment);
    if (!logged || logged.index > index) return { index, reason: "opened ballot was never committed before the opening" };
    if (logged.round !== JSON.stringify(opening.round)) return { index, reason: "opened ballot belongs to another round" };
    if (replaced.has(opening.commitment)) return { index, reason: "opened ballot is not the final version" };
  }
  return null;
}
