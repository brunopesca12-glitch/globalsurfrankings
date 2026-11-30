import { prisma } from "@/lib/db";

/** The desk highlights an open request after this many days. */
export const DATA_REQUEST_WATCH_DAYS = 10;
/** A deletion request is overdue after the 15 days promised on the account page. */
export const DATA_REQUEST_DEADLINE_DAYS = 15;

const DAY_MS = 86_400_000;

export function dataRequestMark(
  row: { kind: string; status: string; createdAt: Date },
  now = new Date(),
): "done" | "overdue" | "watch" | "open" {
  if (row.status !== "OPEN") return "done";
  const age = now.getTime() - row.createdAt.getTime();
  if (row.kind === "DELETION" && age >= DATA_REQUEST_DEADLINE_DAYS * DAY_MS) return "overdue";
  if (age >= DATA_REQUEST_WATCH_DAYS * DAY_MS) return "watch";
  return "open";
}

/** Stamps open deletion requests that have passed 15 days. Does not send email. */
export async function recordOverdueDeletionRequests(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - DATA_REQUEST_DEADLINE_DAYS * DAY_MS);
  const result = await prisma.dataRequest.updateMany({
    where: { kind: "DELETION", status: "OPEN", createdAt: { lte: cutoff }, overdueRecordedAt: null },
    data: { overdueRecordedAt: now },
  });
  return result.count;
}
