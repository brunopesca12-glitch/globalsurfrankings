import type { CategoryCode, College, Prisma, Sex } from "@prisma/client";
import { prisma } from "@/lib/db";
import { resultsWeek } from "@/lib/iso-week";
import { merkleRoot, verdictQuorum } from "@/lib/receipt";
import { groupByModalityContest } from "@/lib/leaderboard";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { verdictInsertionOrder, type ProposedVerdict } from "@/lib/tribunal";
import { appendEvents } from "@/lib/public-log/append";
import {
  AGGREGATION_VERSION,
  aggregate,
  contestKeyOf,
  decideWaves,
  outputSha256,
  type AggregationWave,
  type BoardRow,
  type OpenedBallot,
} from "@/lib/public-log/aggregation";

type Tx = Prisma.TransactionClient;

export type VerdictResult = { placed: number; held: number };

/**
 * Publish a submitted wave once its competition week has closed and at least
 * seven distinct judges have placed it. The surfer's own weekly duty is separate:
 * three placements of other athletes' waves release every wave they sent that week.
 * A short bench stays in the queue and keeps its submission week.
 */
export async function runMondayVerdict(now = new Date()): Promise<VerdictResult> {
  const week = resultsWeek(now);
  const quorum = verdictQuorum();
  return prisma.$transaction(
    async (tx) => {
      const submitted = await tx.entry.findMany({
        where: { status: "SUBMITTED", placement: null },
        include: { athlete: { select: { userId: true } } },
        orderBy: { createdAt: "asc" },
      });
      const run = await tx.verdictRun.create({
        data: { isoYear: week.isoYear, isoWeek: week.isoWeek, placed: 0, held: 0 },
      });
      if (submitted.length === 0) {
        await logRun(tx, { runId: run.id, week, now, quorum, waves: [], ballotIds: new Map(), boardsBefore: {} });
        return { placed: 0, held: 0 };
      }

      const userIds = [...new Set(submitted.map((entry) => entry.athlete.userId))];
      const heldIds = await loadHeldSubmissionIds(tx, userIds);

      const entryIds = submitted.map((entry) => entry.id);
      const sealed = await tx.ballot.findMany({
        where: { entryId: { in: entryIds }, status: "SEALED", place: { gte: 1 } },
        select: { id: true, entryId: true, college: true, place: true, userId: true },
      });
      // The judge key is the account id here (distinct judges for the quorum); the log gets the ballot id,
      // which is distinct for the same judges because (userId, entryId) is unique on Ballot.
      const byEntry = new Map<string, OpenedBallot[]>();
      const ballotIds = new Map<string, string[]>();
      const ownerByEntry = new Map(submitted.map((entry) => [entry.id, entry.athlete.userId]));
      for (const ballot of sealed) {
        if (ballot.place == null) continue;
        const own = ballot.userId === ownerByEntry.get(ballot.entryId);
        if (own) continue;
        const list = byEntry.get(ballot.entryId) ?? [];
        list.push({ judge: ballot.userId, college: ballot.college, place: ballot.place });
        byEntry.set(ballot.entryId, list);
        const ids = ballotIds.get(ballot.entryId) ?? [];
        ids.push(ballot.id);
        ballotIds.set(ballot.entryId, ids);
      }

      type Ready = {
        id: string;
        themeId: string;
        category: CategoryCode;
        sex: Sex;
        athleteId: string;
        createdAt: Date;
        place: number;
        seats: { college: College; place: number | null }[];
        verdicts: { college: College; place: number | null; ballots: number }[];
      };
      const ready: Ready[] = [];
      let held = 0;

      // Steps 3-5 of lib/public-log/aggregation.ts: the same pure decision the log replay runs.
      const waves: AggregationWave[] = submitted.map((entry) => ({
        id: entry.id,
        contest: { theme: entry.themeId, category: entry.category, sex: entry.sex },
        submittedAtMs: entry.createdAt.getTime(),
        isoYear: entry.isoYear,
        isoWeek: entry.isoWeek,
        dutyHeld: heldIds.has(entry.id),
        ballots: byEntry.get(entry.id) ?? [],
      }));
      const decisions = decideWaves({ asOfMs: now.getTime(), quorum, waves });
      for (let index = 0; index < submitted.length; index += 1) {
        const entry = submitted[index]!;
        const decision = decisions[index]!;
        if (decision.outcome === "not_closed") continue;
        if (decision.outcome === "held_duty" || decision.outcome === "held_no_place") {
          held += 1;
          continue;
        }
        if (decision.outcome === "held_quorum") {
          await holdWave(tx, entry, week);
          held += 1;
          continue;
        }
        ready.push({
          id: entry.id,
          themeId: entry.themeId,
          category: entry.category,
          sex: entry.sex,
          athleteId: entry.athleteId,
          createdAt: entry.createdAt,
          place: decision.place!,
          seats: decision.verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place })),
          verdicts: decision.verdicts,
        });
      }

      const groups = groupByModalityContest(
        ready.map((wave) => ({ ...wave, modalityKey: wave.themeId })),
      );

      let placed = 0;
      const boardsBefore: Record<string, BoardRow[]> = {};
      for (const group of groups.values()) {
        const sample = group[0]!;
        const board = await tx.board.upsert({
          where: {
            themeId_category_sex: { themeId: sample.themeId, category: sample.category, sex: sample.sex },
          },
          create: { themeId: sample.themeId, category: sample.category, sex: sample.sex },
          update: {},
        });
        const before = await tx.placement.findMany({
          where: { boardId: board.id },
          orderBy: { place: "asc" },
          select: { entryId: true, place: true },
        });
        boardsBefore[contestKeyOf({ theme: sample.themeId, category: sample.category, sex: sample.sex })] = before.map(
          (row) => ({ entry: row.entryId, place: row.place }),
        );
        const proposed: ProposedVerdict[] = group.map((wave) => ({
          id: wave.id,
          place: wave.place,
          createdAt: wave.createdAt.getTime(),
          seats: wave.seats,
        }));
        for (const wave of verdictInsertionOrder(proposed)) {
          const source = group.find((item) => item.id === wave.id)!;
          const count = await tx.placement.count({ where: { boardId: board.id } });
          const place = Math.min(Math.max(wave.place, 1), count + 1);
          await insertAt(tx, board.id, wave.id, source.athleteId, place);
          await tx.collegeVerdict.createMany({
            data: source.verdicts.map((verdict) => ({
              entryId: wave.id,
              college: verdict.college,
              place: verdict.place,
              ballots: verdict.ballots,
              runId: run.id,
            })),
          });
          placed += 1;
        }
      }

      await tx.verdictRun.update({ where: { id: run.id }, data: { placed, held } });
      const published = await tx.weekRoot.findUnique({
        where: { isoYear_isoWeek: { isoYear: week.isoYear, isoWeek: week.isoWeek } },
        select: { id: true },
      });
      if (!published) {
        const hashes = await tx.voteCommit.findMany({
          where: { isoYear: week.isoYear, isoWeek: week.isoWeek },
          select: { payloadHash: true },
        });
        await tx.weekRoot.create({
          data: {
            isoYear: week.isoYear,
            isoWeek: week.isoWeek,
            merkleRoot: merkleRoot(hashes.map((row) => row.payloadHash)),
            voteCount: hashes.length,
          },
        });
      }
      await logRun(tx, { runId: run.id, week, now, quorum, waves, ballotIds, boardsBefore });
      return { placed, held };
    },
    { timeout: 60_000 },
  );
}

async function holdWave(
  tx: Tx,
  entry: { id: string; rolloverCount: number; lastHoldYear: number | null; lastHoldWeek: number | null },
  week: { isoYear: number; isoWeek: number },
) {
  const sameWeek = entry.lastHoldYear === week.isoYear && entry.lastHoldWeek === week.isoWeek;
  await tx.entry.update({
    where: { id: entry.id },
    data: {
      holdReason: "QUORUM",
      lastHoldYear: week.isoYear,
      lastHoldWeek: week.isoWeek,
      rolloverCount: sameWeek ? entry.rolloverCount : { increment: 1 },
    },
  });
}

/** Shift from the worst place so the (board, place) unique key never collides. */
async function insertAt(tx: Tx, boardId: string, entryId: string, athleteId: string, place: number) {
  const current = await tx.placement.findMany({ where: { boardId }, orderBy: { place: "desc" } });
  for (const row of current) {
    if (row.place >= place) {
      await tx.placement.update({ where: { id: row.id }, data: { place: row.place + 1 } });
    }
  }
  await tx.placement.create({ data: { boardId, entryId, athleteId, place } });
  await tx.entry.update({ where: { id: entryId }, data: { status: "PLACED", holdReason: "NONE" } });
  await tx.ballot.deleteMany({ where: { entryId, status: "OPEN" } });
}

/**
 * Pacote nº 4, instr. 1 and 5: the run's events, one INSERT, same transaction. Ballots are opened only
 * after judging closed (Sunday 23:59:59.999 UTC−03), each with an opaque judge key (the ballot id), the
 * college and the place; no account id, no name. The result carries the boards it started from, the
 * aggregation version and the commit of the code that ran (Vercel's VERCEL_GIT_COMMIT_SHA).
 */
async function logRun(
  tx: Tx,
  input: {
    runId: string;
    week: { isoYear: number; isoWeek: number };
    now: Date;
    quorum: number;
    waves: readonly AggregationWave[];
    ballotIds: ReadonlyMap<string, string[]>;
    boardsBefore: Record<string, BoardRow[]>;
  },
) {
  const decisions = decideWaves({ asOfMs: input.now.getTime(), quorum: input.quorum, waves: input.waves });
  const events: { type: "ballot_opening" | "judging_duty_fulfilled" | "result"; content: Record<string, unknown> }[] = [];
  const logWaves: AggregationWave[] = [];
  const dutyHeld: { entry: string; wave: Record<string, unknown> }[] = [];
  input.waves.forEach((wave, index) => {
    const outcome = decisions[index]!.outcome;
    if (outcome === "not_closed") return;
    const meta = { contest: wave.contest, submittedAtMs: wave.submittedAtMs, round: { isoYear: wave.isoYear, isoWeek: wave.isoWeek } };
    if (outcome === "held_duty") {
      dutyHeld.push({ entry: wave.id, wave: meta });
      logWaves.push({ ...wave, ballots: [] });
      return;
    }
    const ids = input.ballotIds.get(wave.id) ?? [];
    const ballots = wave.ballots
      .map((ballot, at) => ({ judge: ids[at]!, college: ballot.college, place: ballot.place }))
      .sort((a, b) => (a.judge < b.judge ? -1 : a.judge > b.judge ? 1 : 0));
    logWaves.push({ ...wave, ballots });
    events.push({ type: "judging_duty_fulfilled", content: { run: input.runId, entry: wave.id } });
    events.push({ type: "ballot_opening", content: { run: input.runId, entry: wave.id, wave: meta, ballots } });
  });
  dutyHeld.sort((a, b) => (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0));
  const output = aggregate({ asOfMs: input.now.getTime(), quorum: input.quorum, waves: logWaves, boardsBefore: input.boardsBefore });
  events.push({
    type: "result",
    content: {
      version: 1,
      run: { id: input.runId, isoYear: input.week.isoYear, isoWeek: input.week.isoWeek },
      asOfMs: input.now.getTime(),
      quorum: input.quorum,
      aggregation: { version: AGGREGATION_VERSION, commit: process.env.VERCEL_GIT_COMMIT_SHA?.trim() || null },
      dutyHeld,
      boardsBefore: input.boardsBefore,
      output,
      outputSha256: outputSha256(output),
    },
  });
  await appendEvents(tx, events);
}
