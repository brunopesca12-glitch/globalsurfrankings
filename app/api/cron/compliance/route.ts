import { list, del } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { cronAuthorized } from "@/lib/monday";
import { eraseDueAccounts } from "@/lib/account-erasure";
import { purgeExpiredRemovalLogs } from "@/lib/entry-removal";
import { recordOverdueDeletionRequests } from "@/lib/privacy-clock";
import { eraseAccount } from "@/lib/erasure";
import { OUTBOX_TTL_MS, abandonedUploadAgeMs } from "@/lib/cleanup";

export const dynamic = "force-dynamic";

/** Daily retention: expired guardian consent, unanswered minor accounts, old outbox mail, abandoned uploads. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const consents = await prisma.guardianConsent.deleteMany({ where: { purgeAfter: { lte: now } } });
  const outboxCutoff = new Date(now.getTime() - OUTBOX_TTL_MS);
  const outbox = await prisma.emailOutbox.deleteMany({ where: { createdAt: { lte: outboxCutoff } } });

  const pending = await prisma.user.findMany({
    where: { accountStatus: "PENDING_GUARDIAN" },
    select: {
      id: true,
      guardianTokens: { where: { purpose: "ACCEPT", usedAt: null }, select: { expiresAt: true } },
    },
  });
  let accounts = 0;
  for (const user of pending) {
    const open = user.guardianTokens.some((token) => token.expiresAt > now);
    if (open) continue;
    await eraseAccount(user.id);
    accounts += 1;
  }

  accounts += await eraseDueAccounts(now);
  const removalLogs = await purgeExpiredRemovalLogs(now);
  const overdueRequests = await recordOverdueDeletionRequests(now);

  let blobs = 0;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // Private originals only. The URL was never public. This deletes abandoned files after 24 hours.
    const stored = await list({ prefix: "waves/" });
    for (const blob of stored.blobs) {
      if (!abandonedUploadAgeMs(blob.uploadedAt, now)) continue;
      await del(blob.url).catch(() => undefined);
      blobs += 1;
    }
  }

  return Response.json({ ok: true, consents: consents.count, outbox: outbox.count, accounts, blobs, removalLogs, overdueRequests });
}
