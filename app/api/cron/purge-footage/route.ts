import { prisma } from "@/lib/db";
import { alignOriginalRetentionToSeasonAudit, purgeExpiredPrivateFootage } from "@/lib/footage-purge";
import { cronAuthorized } from "@/lib/monday";

export const dynamic = "force-dynamic";

/** Deletes private originals whose retention date has passed. Public copies and content hashes stay on the entry. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  await alignOriginalRetentionToSeasonAudit(prisma);
  const removed = await purgeExpiredPrivateFootage(prisma);
  return Response.json({ ok: true, removed });
}
