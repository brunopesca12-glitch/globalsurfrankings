import { prisma } from "@/lib/db";
import { judgingWeek } from "@/lib/iso-week";
import { countPortalWeek, EMPTY_PORTAL_WEEK, type PortalWeekCounts } from "@/lib/portal-week";

/** Current judging week's waves, placements and judges, read from the public log. Zeros when the log cannot be read. */
export async function loadPortalWeekCounts(now: Date): Promise<PortalWeekCounts> {
  try {
    const rows = await prisma.publicLogEvent.findMany({
      where: { type: { in: ["submission", "wave_withdrawal", "ballot_commitment", "ballot_opening"] } },
      orderBy: { id: "asc" },
      select: { type: true, content: true },
    });
    return countPortalWeek(
      rows.map((row) => ({ type: row.type, content: row.content })),
      judgingWeek(now),
    );
  } catch {
    return { ...EMPTY_PORTAL_WEEK };
  }
}
