import { prisma } from "@/lib/db";

/** The desk highlights an open request after this many days. */
export const DATA_REQUEST_WATCH_DAYS = 10;
/** Access, correction, and deletion requests are overdue after 15 days. */
export const DATA_REQUEST_DEADLINE_DAYS = 15;

const DAY_MS = 86_400_000;

export function dataRequestMark(
  row: { kind: string; status: string; createdAt: Date },
  now = new Date(),
): "done" | "overdue" | "watch" | "open" {
  if (row.status !== "OPEN") return "done";
  const age = now.getTime() - row.createdAt.getTime();
  if (age >= DATA_REQUEST_DEADLINE_DAYS * DAY_MS) return "overdue";
  if (age >= DATA_REQUEST_WATCH_DAYS * DAY_MS) return "watch";
  return "open";
}

/** Stamps open access, correction, and deletion requests that have passed 15 days. Does not send email. */
export async function recordOverdueDeletionRequests(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - DATA_REQUEST_DEADLINE_DAYS * DAY_MS);
  const result = await prisma.dataRequest.updateMany({
    where: { status: "OPEN", createdAt: { lte: cutoff }, overdueRecordedAt: null },
    data: { overdueRecordedAt: now },
  });
  return result.count;
}
