import { prisma } from "@/lib/db";
import { defenseWindowDays } from "@/lib/retention";

/** Starts the seven-day clock. A second call does not move a clock that already started. */
export async function deliverConductNotice(caseId: string, at = new Date()): Promise<Date | null> {
  const defenseDueAt = new Date(at.getTime() + defenseWindowDays() * 86_400_000);
  await prisma.conductCase.updateMany({
    where: { id: caseId, status: { in: ["OPEN", "DEFENSE"] }, noticeDeliveredAt: null },
    data: { noticeDeliveredAt: at, defenseDueAt },
  });
  const row = await prisma.conductCase.findUnique({
    where: { id: caseId },
    select: { defenseDueAt: true },
  });
  return row?.defenseDueAt ?? null;
}
