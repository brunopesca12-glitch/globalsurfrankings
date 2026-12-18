import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { canonicalize } from "@/lib/public-log/jcs";

/**
 * Pacote nº 4 instr. 1 and 4, as interpreted by ORDEM_DEV_2026-12-11_1213.md lines 5, 19-20:
 * every vote, change of vote and "Undo" writes a new version of the judge's ballot for that round
 * (week, theme, category, sex). The log event carries only the commitment SHA-256(canonical ballot ‖ salt),
 * the commitment of the version it replaces, the round and a count. Nothing else is visible during the
 * week: no judge, no wave, no place. An "Undo" is a retraction version; nothing is ever removed.
 *
 * The canonical ballot is RFC 8785 text built from the judge's SEALED Ballot rows of that round, in place
 * order: {"items":[{"college":"…","entry":"…","place":n},…],"round":{"contest":{"category":…,"sex":…,"theme":…},"isoWeek":n,"isoYear":n}}.
 * A desktop placement that compared neighbors adds `"pairs"` on that item only
 * ({"answer","neighbor","slot"}, slot order). A ballot with no BallotPairAnswer rows keeps the historical
 * item, so a commitment written before those answers existed still matches.
 * It is built in SQL so the whole write (ballot version + log event) is ONE statement in the caller's
 * transaction: one database round trip, no read before it (tests/public-log-ballot-db.test.ts).
 * Ids are cuids and enum values ([a-z0-9_]), so the SQL text equals the RFC 8785 text; the test checks it
 * against canonicalize().
 */
export type BallotAction = "vote" | "change" | "retraction";

export type BallotRound = { isoYear: number; isoWeek: number; themeId: string; category: string; sex: string };

export function roundCanonical(round: BallotRound): string {
  return canonicalize(
    { contest: { category: round.category, sex: round.sex, theme: round.themeId }, isoWeek: round.isoWeek, isoYear: round.isoYear },
    { integersOnly: true },
  );
}

const SAFE = /^[A-Za-z0-9_-]+$/;

export async function logBallotVersion(
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  input: { userId: string; round: BallotRound; action: BallotAction; onlyIfChanged?: boolean },
): Promise<void> {
  const { round } = input;
  for (const value of [input.userId, round.themeId, round.category, round.sex, input.action]) {
    if (!SAFE.test(value)) throw new Error("ballot version: unexpected identifier");
  }
  const roundJson = roundCanonical(round);
  const salt = randomBytes(32);
  await tx.$executeRaw`
    WITH pairrows AS (
      SELECT "ballotId" AS bid,
             '[' || string_agg(
               '{"answer":"' || "answer" || '","neighbor":"' || "neighborEntryId" || '","slot":"' || "slot" || '"}',
               ',' ORDER BY "slot", "neighborEntryId"
             ) || ']' AS pairjson
      FROM "BallotPairAnswer"
      WHERE "answer" IN ('neighbor', 'incoming')
        AND "slot" IN ('above', 'below')
        AND "neighborEntryId" ~ '^[A-Za-z0-9_-]+$'
      GROUP BY "ballotId"
    ),
    items AS (
      SELECT b."place" AS place, b."entryId" AS entry,
             '{"college":"' || b."college"::text || '","entry":"' || b."entryId" || '"'
             || CASE WHEN pr.pairjson IS NOT NULL THEN ',"pairs":' || pr.pairjson ELSE '' END
             || ',"place":' || b."place"::text || '}' AS item
      FROM "Ballot" b
      JOIN "Entry" e ON e."id" = b."entryId"
      LEFT JOIN pairrows pr ON pr.bid = b."id"
      WHERE b."userId" = ${input.userId} AND b."status" = 'SEALED' AND b."place" IS NOT NULL
        AND b."isoYear" = ${round.isoYear} AND b."isoWeek" = ${round.isoWeek}
        AND e."themeId" = ${round.themeId} AND e."category"::text = ${round.category} AND e."sex"::text = ${round.sex}
    ),
    ballot AS (
      SELECT '{"items":[' || coalesce(string_agg(item, ',' ORDER BY place, entry), '')
             || '],"round":' || ${roundJson}::text || '}' AS text,
             count(*)::int AS n
      FROM items
    ),
    prev AS (
      SELECT v."commitment", v."ballot" FROM "BallotVersion" v
      WHERE v."userId" = ${input.userId} AND v."themeId" = ${round.themeId} AND v."category"::text = ${round.category}
        AND v."sex"::text = ${round.sex} AND v."isoYear" = ${round.isoYear} AND v."isoWeek" = ${round.isoWeek}
      ORDER BY v."id" DESC LIMIT 1
    ),
    c AS (
      SELECT text, n, encode(sha256(convert_to(text, 'UTF8') || ${salt}::bytea), 'hex') AS commitment,
             (SELECT "commitment" FROM prev) AS replaces
      FROM ballot
      -- A place shift in another round of the same stack writes a version only when that ballot changed.
      WHERE NOT (${input.onlyIfChanged === true}::boolean AND EXISTS (SELECT 1 FROM prev WHERE prev."ballot" = ballot.text))
    ),
    stored AS (
      INSERT INTO "BallotVersion" ("userId", "themeId", "category", "sex", "isoYear", "isoWeek", "action", "ballot", "salt", "commitment", "replaces")
      SELECT ${input.userId}, ${round.themeId}, ${round.category}::"CategoryCode", ${round.sex}::"Sex", ${round.isoYear}, ${round.isoWeek},
             ${input.action}, text, encode(${salt}::bytea, 'hex'), commitment, replaces
      FROM c
    ),
    content AS (
      SELECT '{"action":"' || ${input.action}::text || '","commitment":"' || commitment || '","count":' || n::text
             || ',"replaces":' || coalesce('"' || replaces || '"', 'null') || ',"round":' || ${roundJson}::text || '}' AS t
      FROM c
    )
    INSERT INTO "PublicLogEvent" ("type", "content", "contentHash")
    SELECT 'ballot_commitment'::"PublicLogEventType", t, encode(sha256(convert_to(t, 'UTF8')), 'hex') FROM content`;
}

/** Recompute a commitment the way the SQL does: SHA-256 over the UTF-8 ballot text followed by the raw salt. */
export function commitmentOf(ballotText: string, saltHex: string): string {
  return createHash("sha256").update(Buffer.from(ballotText, "utf8")).update(Buffer.from(saltHex, "hex")).digest("hex");
}
