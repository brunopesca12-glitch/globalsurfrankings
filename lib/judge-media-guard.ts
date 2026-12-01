import { prisma } from "@/lib/db";
import { judgeAccessSecret } from "@/lib/judge-access-policy";
import { judgeMediaWouldServe, openPairEntryIds, type OpenPairBallot } from "@/lib/judge-video";
import { athleteAccess } from "@/lib/minor-privacy";

function isMinorBand(band: string | null): boolean {
  return band === "13-15" || band === "16-17";
}

/** Same refusal as the media route: do not write a judgment the judge could not watch. */
export async function judgeMediaRefusesBallot(userId: string, ballotId: string): Promise<boolean> {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId },
    select: { status: true, entryId: true, boardEntryIds: true, lo: true, hi: true },
  });
  if (!ballot) return true;
  const pair: OpenPairBallot = {
    status: ballot.status === "OPEN" ? "OPEN" : "SEALED",
    entryId: ballot.entryId,
    boardEntryIds: ballot.boardEntryIds,
    lo: ballot.lo,
    hi: ballot.hi,
  };
  const ids = [ballot.entryId, ...ballot.boardEntryIds];
  const rows = await prisma.entry.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      athlete: {
        select: {
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
    },
  });
  const minorById = new Map(
    rows.map((row) => [
      row.id,
      isMinorBand(
        athleteAccess({
          birthDate: row.athlete.birthDate,
          accountStatus: row.athlete.user.accountStatus,
          signedUpMinor: row.athlete.user.signedUpMinor,
          publicOptIn: row.athlete.user.publicOptIn,
        }).band,
      ),
    ]),
  );
  const watched = openPairEntryIds(pair);
  if (watched.length === 0) return true;
  const secret = judgeAccessSecret();
  for (const entryId of watched) {
    if (!judgeMediaWouldServe({ entryId, minor: minorById.get(entryId) === true, ballots: [pair], secret })) return true;
  }
  return false;
}
