import { prisma } from "@/lib/db";
import { cronAuthorized } from "@/lib/monday";

export const dynamic = "force-dynamic";

/** Deletes private originals whose retention date has passed. Public copies and content hashes stay on the entry. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const removed = await prisma.privateFootage.deleteMany({ where: { retainUntil: { lte: new Date() } } });
  return Response.json({ ok: true, removed: removed.count });
}
