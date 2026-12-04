import { list } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { cronAuthorized } from "@/lib/monday";
import { eraseAccount } from "@/lib/erasure";
import { OUTBOX_TTL_MS, abandonedUploadAgeMs } from "@/lib/cleanup";
import { BlobDeleteError, deletePrivateBlob, listBlobPages, orphanedEntryBlobPaths, recordBlobDeleteFailure } from "@/lib/blob-object";
import { blobReadWriteToken } from "@/lib/blob-token";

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
    try {
      await eraseAccount(user.id);
      accounts += 1;
    } catch (error) {
      if (!(error instanceof BlobDeleteError)) throw error;
    }
  }

  let blobs = 0;
  const blobToken = blobReadWriteToken();
  if (blobToken) {
    // Private originals only. The URL was never public. This deletes abandoned files after 24 hours.
    const stored = await list({ prefix: "waves/", token: blobToken });
    for (const blob of stored.blobs) {
      if (!abandonedUploadAgeMs(blob.uploadedAt, now)) continue;
      const outcome = await deletePrivateBlob(blob.pathname || blob.url);
      if (outcome === "deleted" || outcome === "missing") blobs += 1;
      else recordBlobDeleteFailure(blob.pathname || blob.url);
    }
    const media = await prisma.entryMedia.findMany({ select: { blobPath: true } });
    const footage = await prisma.privateFootage.findMany({ select: { blobPath: true } });
    const referenced = new Set<string>();
    for (const row of [...media, ...footage]) {
      if (row.blobPath) referenced.add(row.blobPath);
    }
    for (const pathname of orphanedEntryBlobPaths(await listBlobPages("entries/"), referenced, now)) {
      const outcome = await deletePrivateBlob(pathname);
      if (outcome === "deleted" || outcome === "missing") blobs += 1;
      else recordBlobDeleteFailure(pathname);
    }
  }

  return Response.json({ ok: true, consents: consents.count, outbox: outbox.count, accounts, blobs });
}
