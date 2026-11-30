import { prisma } from "@/lib/db";
import { heldEntryIds } from "@/lib/footage-hold";

/** Entries the purge must leave: review, an unresolved flag, or an open or defense conduct case. */
export async function loadHeldFootageIds(): Promise<string[]> {
  const openCases = await prisma.conductCase.findMany({
    where: { status: { in: ["OPEN", "DEFENSE"] } },
    select: { userId: true, entryId: true },
  });
  const accountUsers = [
    ...new Set(openCases.flatMap((row) => (row.entryId == null && row.userId ? [row.userId] : []))),
  ];
  const [marked, covered] = await Promise.all([
    prisma.entry.findMany({
      where: {
        OR: [{ reviewStatus: "PENDING_REVIEW" }, { publicationFlags: { some: { resolvedAt: null } } }],
      },
      select: {
        id: true,
        reviewStatus: true,
        athlete: { select: { userId: true } },
        publicationFlags: { where: { resolvedAt: null }, select: { id: true }, take: 1 },
      },
    }),
    accountUsers.length === 0
      ? Promise.resolve([])
      : prisma.entry.findMany({
          where: { athlete: { userId: { in: accountUsers } } },
          select: { id: true, athlete: { select: { userId: true } } },
        }),
  ]);
  const byId = new Map<string, { id: string; athleteUserId: string; reviewStatus: string; unresolvedFlag: boolean }>();
  for (const entry of marked) {
    byId.set(entry.id, {
      id: entry.id,
      athleteUserId: entry.athlete.userId,
      reviewStatus: entry.reviewStatus,
      unresolvedFlag: entry.publicationFlags.length > 0,
    });
  }
  for (const entry of covered) {
    const existing = byId.get(entry.id);
    byId.set(entry.id, {
      id: entry.id,
      athleteUserId: entry.athlete.userId,
      reviewStatus: existing?.reviewStatus ?? "CLEAR",
      unresolvedFlag: existing?.unresolvedFlag ?? false,
    });
  }
  for (const row of openCases) {
    if (!row.entryId || !row.userId || byId.has(row.entryId)) continue;
    byId.set(row.entryId, {
      id: row.entryId,
      athleteUserId: row.userId,
      reviewStatus: "CLEAR",
      unresolvedFlag: false,
    });
  }
  return heldEntryIds(
    [...byId.values()],
    openCases.flatMap((row) => (row.userId ? [{ userId: row.userId, entryId: row.entryId }] : [])),
  );
}
