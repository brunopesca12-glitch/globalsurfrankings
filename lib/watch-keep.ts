import { prisma } from "@/lib/db";
import { watchJarFull, type WatchJar } from "@/lib/judge-watch";

/**
 * Clip cookies that the 40-cookie cap must never drop: the new wave of every open ballot of this
 * judge (cookie keyed by that ballot and its own entry, as app/judge/media/[ballotId]/[side] sets
 * it). Only read when the jar is already full, so a normal serve costs no query. A failed read
 * keeps nothing extra; the eviction then falls back to least recently served.
 */
export async function openBallotWatchKeep(
  userId: string,
  jar: Pick<WatchJar, "getAll">,
): Promise<{ ballotId: string; entryId: string }[]> {
  if (!watchJarFull(jar)) return [];
  try {
    const open = await prisma.ballot.findMany({
      where: { userId, status: "OPEN" },
      select: { id: true, entryId: true },
      take: 32,
    });
    return open.map((row) => ({ ballotId: row.id, entryId: row.entryId }));
  } catch {
    return [];
  }
}
