import type { CollegeBallot } from "@/lib/median";
import { prisma } from "@/lib/db";
import { appendEvent } from "@/lib/public-log/append";
import { weeklyPlacesInOrder, type StandingWave } from "@/lib/weekly-standings";

export type VoidResult = { ok: true } | { ok: false; error: "missing" | "not-placed" };

/**
 * Art. 38 and Art. 39. Proven fraud voids a placed wave and its points.
 * The cumulative board closes the gap. That week's remaining waves are placed again
 * by resultant. The public log records the withdrawal. The row stays.
 */
export async function voidPlacedEntry(entryId: string): Promise<VoidResult> {
  if (!entryId) return { ok: false, error: "missing" };
  return prisma.$transaction(async (tx) => {
    const entry = await tx.entry.findUnique({
      where: { id: entryId },
      select: {
        id: true,
        status: true,
        voidedAt: true,
        themeId: true,
        category: true,
        sex: true,
        isoYear: true,
        isoWeek: true,
        placement: { select: { id: true, boardId: true, place: true } },
      },
    });
    if (!entry || entry.voidedAt) return { ok: false, error: "missing" };
    if (entry.status !== "PLACED" || !entry.placement) return { ok: false, error: "not-placed" };

    const removed = entry.placement;
    await tx.placement.delete({ where: { id: removed.id } });
    const higher = await tx.placement.findMany({
      where: { boardId: removed.boardId, place: { gt: removed.place } },
      orderBy: { place: "asc" },
      select: { id: true, place: true },
    });
    for (const row of higher) {
      await tx.placement.update({ where: { id: row.id }, data: { place: row.place - 1 } });
    }
    await tx.entry.update({ where: { id: entry.id }, data: { voidedAt: new Date() } });

    const peers = await tx.entry.findMany({
      where: {
        themeId: entry.themeId,
        category: entry.category,
        sex: entry.sex,
        isoYear: entry.isoYear,
        isoWeek: entry.isoWeek,
        status: "PLACED",
        voidedAt: null,
      },
      select: {
        id: true,
        createdAt: true,
        verdicts: { select: { college: true, place: true } },
      },
    });
    const places = weeklyPlacesInOrder(
      peers.map((row) => standingOf(row.id, row.createdAt, row.verdicts)),
    );
    for (const [id, weeklyPlace] of places) {
      await tx.entry.update({ where: { id }, data: { weeklyPlace } });
    }
    await appendEvent(tx, "wave_withdrawal", { entry: entry.id, reason: "proven-fraud" });
    return { ok: true };
  });
}

function standingOf(
  id: string,
  createdAt: Date,
  verdicts: readonly { college: CollegeBallot["college"]; place: number | null }[],
): StandingWave {
  return {
    id,
    createdAt: createdAt.getTime(),
    seats: verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place })),
  };
}
