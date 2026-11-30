import { prisma } from "@/lib/db";
import type { FeedCard } from "@/lib/feed";
import { judgeAccessSecret, minorHoldBlocksSave } from "@/lib/judge-access-policy";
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

export async function minorVideoSaveRefused(ballotId: string): Promise<boolean> {
  if (!minorHoldBlocksSave(judgeAccessSecret(), true)) return false;
  const ballot = await prisma.ballot.findUnique({
    where: { id: ballotId },
    select: { entryId: true, boardEntryIds: true },
  });
  if (!ballot) return false;
  return idsIncludeMinor([ballot.entryId, ...ballot.boardEntryIds]);
}
