import { prisma } from "@/lib/db";
import { defenseWindowDays } from "@/lib/retention";

/** Starts the seven-day clock. A second call does not move a clock that already started. */
export async function deliverConductNotice(caseId: string, at = new Date()): Promise<Date | null> {
  const row = await prisma.conductCase.findUnique({
    where: { id: caseId },
    select: { noticeDeliveredAt: true, defenseDueAt: true, status: true },
  });
  if (!row || row.status === "DECIDED") return row?.defenseDueAt ?? null;
  if (row.noticeDeliveredAt) return row.defenseDueAt;
  const defenseDueAt = new Date(at.getTime() + defenseWindowDays() * 86_400_000);
  await prisma.conductCase.update({
    where: { id: caseId },
    data: { noticeDeliveredAt: at, defenseDueAt },
  });
  return defenseDueAt;
}
