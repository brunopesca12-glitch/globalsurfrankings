import type { CategoryCode, College, Prisma, Sex } from "@prisma/client";
import { prisma } from "@/lib/db";
import { resultsWeek } from "@/lib/iso-week";
import { merkleRoot, verdictQuorum } from "@/lib/receipt";
import { groupByModalityContest } from "@/lib/leaderboard";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { verdictInsertionOrder, type ProposedVerdict } from "@/lib/tribunal";
import { appendEvents } from "@/lib/public-log/append";
import { openClosedRounds, type OpeningContent } from "@/lib/public-log/openings";
import {
  AGGREGATION_VERSION,
  aggregate,
  contestKeyOf,
  decideWaves,
  outputSha256,
  type AggregationWave,
  type BoardRow,
} from "@/lib/public-log/aggregation";
import { weeklyPlaceForNew, type StandingWave } from "@/lib/weekly-standings";
import type { CollegeBallot } from "@/lib/median";

type Tx = Prisma.TransactionClient;

export type VerdictResult = { placed: number; held: number };

/**
 * Publish a submitted wave once its competition week has closed and at least
 * three distinct judges have placed it. The surfer's own weekly duty is separate:
 * three placements of other athletes' waves release every wave they sent that week.
 * A short bench stays in the queue and keeps its submission week.
 */
export async function runMondayVerdict(now = new Date()): Promise<VerdictResult> {
  const week = resultsWeek(now);
  const quorum = verdictQuorum();
  return prisma.$transaction(
    async (tx) => {
      const submitted = await tx.entry.findMany({
        where: { status: "SUBMITTED", placement: null, reviewStatus: "CLEAR" },
        include: { athlete: { select: { userId: true } } },
        orderBy: { createdAt: "asc" },
      });
      const run = await tx.verdictRun.create({
        data: { isoYear: week.isoYear, isoWeek: week.isoWeek, placed: 0, held: 0 },
      });
      if (submitted.length === 0) {
        await logRun(tx, { runId: run.id, week, now, quorum, waves: [], openings: [], excluded: [], boardsBefore: {} });
        return { placed: 0, held: 0 };
      }

      const userIds = [...new Set(submitted.map((entry) => entry.athlete.userId))];
      const heldIds = await loadHeldSubmissionIds(tx, userIds);

      // Pacote nº 4 instr. 4 and 5 (ORDEM 12/12 nº 2): the ballots counted are the final versions opened at
      // close, read from BallotVersion in this transaction, never the editable Ballot rows.
      const { openings, byEntry, excluded } = await openClosedRounds(tx, {
        runId: run.id,
        now,
        submitted: submitted.map((entry) => ({
          id: entry.id,
          themeId: entry.themeId,
          category: entry.category,
          sex: entry.sex,
          athleteUserId: entry.athlete.userId,
        })),
      });

      type Ready = {
        id: string;
        themeId: string;
        category: CategoryCode;
        sex: Sex;
        athleteId: string;
        createdAt: Date;
        isoYear: number;
        isoWeek: number;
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
        if (decision.outcome === "held_duty") {
          await tx.entry.update({ where: { id: entry.id }, data: { holdReason: "DUTY" } });
          held += 1;
          continue;
        }
        if (decision.outcome === "held_no_place") {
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
          isoYear: entry.isoYear,
          isoWeek: entry.isoWeek,
          place: decision.place!,
          seats: decision.verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place })),
          verdicts: decision.verdicts,
        });
      }

      const weeklyPlaceById = await weeklyPlacesForReady(tx, ready);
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
          await insertAt(tx, board.id, wave.id, source.athleteId, place, weeklyPlaceById.get(wave.id) ?? 1);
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
      await logRun(tx, { runId: run.id, week, now, quorum, waves, openings, excluded, boardsBefore });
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

/**
 * Weekly place among that week's qualifying waves. Already stored weekly places are left as they are,
 * so a later rollover wave does not rewrite points that have already been published.
 */
async function weeklyPlacesForReady(
  tx: Tx,
  ready: readonly {
    id: string;
    themeId: string;
    category: CategoryCode;
    sex: Sex;
    isoYear: number;
    isoWeek: number;
    createdAt: Date;
    seats: readonly CollegeBallot[];
  }[],
): Promise<Map<string, number>> {
  const places = new Map<string, number>();
  const groups = new Map<string, typeof ready[number][]>();
  for (const wave of ready) {
    const key = `${wave.themeId}:${wave.category}:${wave.sex}:${wave.isoYear}:${wave.isoWeek}`;
    const list = groups.get(key) ?? [];
    list.push(wave);
    groups.set(key, list);
  }
  for (const group of groups.values()) {
    const sample = group[0]!;
    const existing = await tx.entry.findMany({
      where: {
        themeId: sample.themeId,
        category: sample.category,
        sex: sample.sex,
        isoYear: sample.isoYear,
        isoWeek: sample.isoWeek,
        status: "PLACED",
        voidedAt: null,
        weeklyPlace: { not: null },
        id: { notIn: group.map((wave) => wave.id) },
      },
      select: {
        id: true,
        createdAt: true,
        verdicts: { select: { college: true, place: true } },
      },
    });
    const assigned = weeklyPlaceForNew(
      group.map((wave) => standingOf(wave.id, wave.createdAt, wave.seats)),
      existing.map((row) =>
        standingOf(
          row.id,
          row.createdAt,
          row.verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place })),
        ),
      ),
    );
    for (const [id, place] of assigned) places.set(id, place);
  }
  return places;
}

function standingOf(id: string, createdAt: Date, seats: readonly CollegeBallot[]): StandingWave {
  return { id, createdAt: createdAt.getTime(), seats };
}

/** Shift the cumulative board for display. Weekly places of waves already scored are not rewritten. */
async function insertAt(
  tx: Tx,
  boardId: string,
  entryId: string,
  athleteId: string,
  place: number,
  weeklyPlace: number,
) {
  const current = await tx.placement.findMany({ where: { boardId }, orderBy: { place: "desc" } });
  for (const row of current) {
    if (row.place >= place) {
      await tx.placement.update({ where: { id: row.id }, data: { place: row.place + 1 } });
    }
  }
  await tx.placement.create({ data: { boardId, entryId, athleteId, place } });
  await tx.entry.update({
    where: { id: entryId },
    data: { status: "PLACED", holdReason: "NONE", weeklyPlace },
  });
  await tx.ballot.deleteMany({ where: { entryId, status: "OPEN" } });
}

/**
 * Pacote nº 4, instr. 1, 4 and 5: the run's events, one INSERT, same transaction, in this order: the ballot
 * openings not yet in the log (each judge's final ballot of each closed round, under the judge's public
 * identifier), one judging_duty_fulfilled per wave decided, and the result. The result carries the boards it
 * started from, the waves held for the duty, the own-wave ballots left out, the aggregation version and the
 * commit of the code that ran (Vercel's VERCEL_GIT_COMMIT_SHA).
 */
async function logRun(
  tx: Tx,
  input: {
    runId: string;
    week: { isoYear: number; isoWeek: number };
    now: Date;
    quorum: number;
    waves: readonly AggregationWave[];
    openings: readonly OpeningContent[];
    excluded: readonly { judge: string; entry: string }[];
    boardsBefore: Record<string, BoardRow[]>;
  },
) {
  const decisions = decideWaves({ asOfMs: input.now.getTime(), quorum: input.quorum, waves: input.waves });
  const events: { type: "ballot_opening" | "judging_duty_fulfilled" | "result"; content: Record<string, unknown> }[] =
    input.openings.map((opening) => ({ type: "ballot_opening" as const, content: { ...opening } }));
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
    logWaves.push(wave);
    events.push({ type: "judging_duty_fulfilled", content: { run: input.runId, entry: wave.id, wave: meta } });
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
      excluded: input.excluded,
      boardsBefore: input.boardsBefore,
      output,
      outputSha256: outputSha256(output),
    },
  });
  await appendEvents(tx, events);
}
