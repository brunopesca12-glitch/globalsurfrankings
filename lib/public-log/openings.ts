import type { CategoryCode, College, Prisma, Sex } from "@prisma/client";
import { judgingHasClosed } from "@/lib/iso-week";
import { logBallotVersion, roundCanonical, type BallotRound } from "@/lib/public-log/ballot-events";
import type { OpenedBallot } from "@/lib/public-log/aggregation";
import { birthDateFromStored } from "@/lib/dob-crypto";
import { publicJudgeLabel } from "@/lib/public-log/judge-name";
import { receiptHmacSecret } from "@/lib/receipt";

/**
 * Pacote nº 4 instr. 4 with ORDEM 12/12 nº 2: when judging closes (Sunday 23:59:59.999 UTC), the FINAL
 * version of each judge's ballot for each round is opened in the public log under the judge's public
 * profile identifier (the athlete profile slug), with the canonical ballot (college tag on every item), its
 * salt and its commitment. A judge under 18 is opened under a stable non-identifying code instead of a name
 * (Art. 16, Bruno 16/12 14:18); the ballot content is unchanged. The Monday result is computed from these openings.
 *
 * A ballot sealed before the log existed has no version: at close it gets one (a ballot_commitment written
 * after close, so anyone sees it is late) and is opened like the rest.
 */
type Tx = Prisma.TransactionClient;

export type OpeningContent = {
  run: string;
  /** The judge's public name: profile identifier (athlete slug), else the account display name. Never null. */
  judge: string;
  round: { contest: { category: string; sex: string; theme: string }; isoWeek: number; isoYear: number };
  ballot: string;
  salt: string;
  commitment: string;
  committedAtMs: number;
};

export type BallotItem = { college: College; entry: string; place: number };

/** The key that tells judges apart in the aggregation: the public identifier, or the commitment if none. */
export function judgeKeyOf(opening: Pick<OpeningContent, "judge" | "commitment">): string {
  return opening.judge;
}

export function roundKeyOf(round: OpeningContent["round"]): string {
  return `${round.isoYear}:${round.isoWeek}:${round.contest.theme}:${round.contest.category}:${round.contest.sex}`;
}

/**
 * Ballots per wave from openings, latest opening per (judge, round) wins, own waves excluded.
 * Shared by the Monday run and the replay so both read openings the same way.
 */
export function ballotsFromOpenings(
  openings: readonly Pick<OpeningContent, "judge" | "commitment" | "round" | "ballot">[],
  entries: ReadonlySet<string>,
  excluded: readonly { judge: string; entry: string }[],
): Map<string, OpenedBallot[]> {
  const latest = new Map<string, (typeof openings)[number]>();
  for (const opening of openings) latest.set(`${judgeKeyOf(opening)}|${roundKeyOf(opening.round)}`, opening);
  const skip = new Set(excluded.map((row) => `${row.judge}|${row.entry}`));
  const byEntry = new Map<string, OpenedBallot[]>();
  for (const opening of latest.values()) {
    const judge = judgeKeyOf(opening);
    for (const item of (JSON.parse(opening.ballot) as { items: BallotItem[] }).items) {
      if (!entries.has(item.entry) || skip.has(`${judge}|${item.entry}`)) continue;
      const list = byEntry.get(item.entry) ?? [];
      list.push({ judge, college: item.college, place: item.place });
      byEntry.set(item.entry, list);
    }
  }
  for (const list of byEntry.values()) list.sort((a, b) => (a.judge < b.judge ? -1 : a.judge > b.judge ? 1 : 0));
  return byEntry;
}

type VersionRow = {
  userId: string;
  themeId: string;
  category: string;
  sex: string;
  isoYear: number;
  isoWeek: number;
  ballot: string;
  salt: string;
  commitment: string;
  createdAt: Date;
  slug: string | null;
  displayName: string;
  userBirth: Date | string | null;
  athleteBirth: Date | string | null;
  userBirthEnc: string | null;
  athleteBirthEnc: string | null;
  signedUpMinor: boolean;
};

/** Real date of birth for the published judge label. Raw SQL does not pass through the Prisma decrypt hook. */
export function openingJudgeBirthDate(row: {
  athleteBirthEnc?: string | null;
  userBirthEnc?: string | null;
  athleteBirth?: Date | string | null;
  userBirth?: Date | string | null;
}): Date | null {
  const opened = birthDateFromStored({
    birthDateEnc: row.athleteBirthEnc || row.userBirthEnc || null,
    birthDate: null,
  });
  if (opened) return opened;
  const clear = row.athleteBirth ?? row.userBirth ?? null;
  const iso = clear instanceof Date ? clear.toISOString().slice(0, 10) : typeof clear === "string" ? clear.slice(0, 10) : "";
  if (!iso || iso === "1970-01-01") return null;
  return clear instanceof Date ? clear : new Date(`${iso}T00:00:00.000Z`);
}

/**
 * In the Monday transaction: version the pre-log ballots of closed rounds, read the final version of every
 * closed round in the run's contests, and return the openings not yet in the log plus the ballots per wave.
 */
export async function openClosedRounds(
  tx: Tx,
  input: {
    runId: string;
    now: Date;
    submitted: readonly { id: string; themeId: string; category: CategoryCode; sex: Sex; athleteUserId: string }[];
  },
): Promise<{ openings: OpeningContent[]; byEntry: Map<string, OpenedBallot[]>; excluded: { judge: string; entry: string }[] }> {
  const empty = { openings: [], byEntry: new Map<string, OpenedBallot[]>(), excluded: [] };
  if (input.submitted.length === 0) return empty;
  const entryIds = input.submitted.map((entry) => entry.id);

  // 1. Sealed ballots with no version (sealed before the log): one version each, at close.
  const missing = await tx.$queryRaw<{ userId: string; themeId: string; category: string; sex: string; isoYear: number; isoWeek: number }[]>`
    SELECT DISTINCT b."userId", e."themeId", e."category"::text AS category, e."sex"::text AS sex, b."isoYear", b."isoWeek"
    FROM "Ballot" b JOIN "Entry" e ON e."id" = b."entryId"
    WHERE b."entryId" = ANY(${entryIds}::text[]) AND b."status" = 'SEALED' AND b."place" >= 1
      AND NOT EXISTS (
        SELECT 1 FROM "BallotVersion" v
        WHERE v."userId" = b."userId" AND v."themeId" = e."themeId" AND v."category" = e."category" AND v."sex" = e."sex"
          AND v."isoYear" = b."isoYear" AND v."isoWeek" = b."isoWeek")
    ORDER BY 1, 2, 3, 4, 5, 6`;
  for (const row of missing) {
    if (!judgingHasClosed(row.isoYear, row.isoWeek, input.now)) continue;
    const round: BallotRound = { isoYear: row.isoYear, isoWeek: row.isoWeek, themeId: row.themeId, category: row.category, sex: row.sex };
    await logBallotVersion(tx, { userId: row.userId, round, action: "vote" });
  }

  // 2. The final version of every closed round in the run's contests.
  const themes = [...new Set(input.submitted.map((entry) => entry.themeId))];
  const versions = await tx.$queryRaw<VersionRow[]>`
    SELECT DISTINCT ON (v."userId", v."themeId", v."category", v."sex", v."isoYear", v."isoWeek")
      v."userId", v."themeId", v."category"::text AS category, v."sex"::text AS sex, v."isoYear", v."isoWeek",
      v."ballot", v."salt", v."commitment", v."createdAt", a."slug", u."name" AS "displayName",
      u."birthDate" AS "userBirth", a."birthDate" AS "athleteBirth",
      u."birthDateEnc" AS "userBirthEnc", a."birthDateEnc" AS "athleteBirthEnc", u."signedUpMinor"
    FROM "BallotVersion" v JOIN "User" u ON u."id" = v."userId" LEFT JOIN "Athlete" a ON a."userId" = v."userId"
    WHERE v."themeId" = ANY(${themes}::text[])
    ORDER BY v."userId", v."themeId", v."category", v."sex", v."isoYear", v."isoWeek", v."id" DESC`;
  const contests = new Set(input.submitted.map((entry) => `${entry.themeId}:${entry.category}:${entry.sex}`));
  const closed = versions.filter(
    (row) => contests.has(`${row.themeId}:${row.category}:${row.sex}`) && judgingHasClosed(row.isoYear, row.isoWeek, input.now),
  );

  // 3. Which of them are already open in the log (a held wave is decided again next Monday).
  const commitments = closed.map((row) => row.commitment);
  const opened = new Set(
    (
      await tx.$queryRaw<{ commitment: string }[]>`
        SELECT ("content"::jsonb ->> 'commitment') AS commitment FROM "PublicLogEvent"
        WHERE "type" = 'ballot_opening' AND ("content"::jsonb ->> 'commitment') = ANY(${commitments}::text[])`
    ).map((row) => row.commitment),
  );

  // One public label per account in this opening: two accounts never share a label (a later one gets " (2)").
  // Adults use the profile slug or display name. A judge under 18 uses a stable code, never a name.
  const secret = receiptHmacSecret();
  const nameOfUser = new Map<string, string>();
  const taken = new Set<string>();
  for (const row of [...closed].sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))) {
    if (nameOfUser.has(row.userId)) continue;
    const base = publicJudgeLabel({
      userId: row.userId,
      slug: row.slug,
      name: row.displayName,
      birthDate: openingJudgeBirthDate(row),
      signedUpMinor: row.signedUpMinor,
      on: input.now,
      secret,
    });
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base} (${n})`;
    taken.add(name);
    nameOfUser.set(row.userId, name);
  }

  const all: OpeningContent[] = closed.map((row) => ({
    run: input.runId,
    judge: nameOfUser.get(row.userId)!,
    round: JSON.parse(roundCanonical({ isoYear: row.isoYear, isoWeek: row.isoWeek, themeId: row.themeId, category: row.category, sex: row.sex })),
    ballot: row.ballot,
    salt: row.salt,
    commitment: row.commitment,
    committedAtMs: row.createdAt.getTime(),
  }));
  all.sort((a, b) => (a.commitment < b.commitment ? -1 : 1));

  // 4. A judge's ballot on their own wave never counts; the result lists it.
  const owner = new Map(input.submitted.map((entry) => [entry.id, entry.athleteUserId]));
  const excluded: { judge: string; entry: string }[] = [];
  closed.forEach((row) => {
    for (const item of (JSON.parse(row.ballot) as { items: BallotItem[] }).items) {
      if (owner.get(item.entry) === row.userId) excluded.push({ judge: nameOfUser.get(row.userId)!, entry: item.entry });
    }
  });
  excluded.sort((a, b) => (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : a.judge < b.judge ? -1 : 1));

  return {
    openings: all.filter((opening) => !opened.has(opening.commitment)),
    byEntry: ballotsFromOpenings(all, new Set(entryIds), excluded),
    excluded,
  };
}
