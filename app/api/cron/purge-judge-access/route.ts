import { prisma } from "@/lib/db";
import { JUDGE_ACCESS_RETENTION_MS } from "@/lib/judge-access-policy";
import { cronAuthorized } from "@/lib/monday";

export const dynamic = "force-dynamic";

/** Once a day. Deletes judge-access rows whose five-year period has ended. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const cutoff = new Date(now.getTime() - JUDGE_ACCESS_RETENTION_MS);
  const removed = await prisma.judgeMinorVideoAccess.deleteMany({
    where: {
      OR: [{ purgeAfter: { lte: now } }, { purgeAfter: null, createdAt: { lte: cutoff } }],
    },
  });
  return Response.json({ ok: true, removed: removed.count });
}
