import { prisma } from "@/lib/db";
import type { FeedCard } from "@/lib/feed";
import { judgeAccessSecret, minorHoldBlocksSave } from "@/lib/judge-access-policy";
import { judgeMediaWouldServe, openPairEntryIds, type OpenPairBallot } from "@/lib/judge-video";
import { athleteAccess } from "@/lib/minor-privacy";

function watchId(src: string): string | null {
  const match = /\/judge\/media\/watch\/([^/?#]+)/.exec(src);
  return match?.[1] ?? null;
}

export function feedWatchIds(card: FeedCard): string[] {
  if (card.kind === "seat") {
    const id = watchId(card.src);
    return id ? [id] : [];
  }
  if (card.kind === "live") {
    return [watchId(card.leftSrc), watchId(card.rightSrc)].filter((id): id is string => Boolean(id));
  }
  return [];
}

async function idsIncludeMinor(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return false;
  const rows = await prisma.entry.findMany({
    where: { id: { in: ids } },
    select: {
      athlete: {
        select: {
          birthDate: true,
          user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
        },
      },
    },
  });
  return rows.some((row) => {
    const band = athleteAccess({
      birthDate: row.athlete.birthDate,
      accountStatus: row.athlete.user.accountStatus,
      signedUpMinor: row.athlete.user.signedUpMinor,
      publicOptIn: row.athlete.user.publicOptIn,
    }).band;
    return band === "13-15" || band === "16-17";
  });
}

export async function judgeFeedHeld(card: FeedCard): Promise<boolean> {
  return minorHoldBlocksSave(judgeAccessSecret(), await idsIncludeMinor(feedWatchIds(card)));
}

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

export async function minorVideoSaveRefused(ballotId: string): Promise<boolean> {
  if (!minorHoldBlocksSave(judgeAccessSecret(), true)) return false;
  const ballot = await prisma.ballot.findUnique({
    where: { id: ballotId },
    select: { entryId: true, boardEntryIds: true },
  });
  if (!ballot) return false;
  return idsIncludeMinor([ballot.entryId, ...ballot.boardEntryIds]);
}
