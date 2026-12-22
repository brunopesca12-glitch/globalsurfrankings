import { prisma } from "@/lib/db";
import { cronAuthorized } from "@/lib/monday";
import { eraseAccount } from "@/lib/erasure";
import { OUTBOX_TTL_MS, abandonedUploadAgeMs } from "@/lib/cleanup";
import {
  BlobDeleteError,
  abandonedWaveBlobPaths,
  blobReferencePath,
  deletePrivateBlob,
  listBlobPages,
  orphanedEntryBlobPaths,
  recordBlobDeleteFailure,
} from "@/lib/blob-object";
import { blobReadWriteToken } from "@/lib/blob-token";
import { monitorLogDaily } from "@/lib/public-log/run";
import { purgeExpiredIpHits } from "@/lib/rate-limit";
import { recordConstitutionHash } from "@/lib/constitution-hash";
import { encryptStoredBirthDates } from "@/lib/dob-backfill";
import { alertIfSpendHigh } from "@/lib/spend-alert";
import { alignOriginalRetentionToSeasonAudit, purgeExpiredPrivateFootage } from "@/lib/footage-purge";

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

  // Pending guardian accounts are no longer deleted. The waiting flow is gone.
  const accounts = 0;
  void eraseAccount;
  void BlobDeleteError;

  let blobs = 0;
  if (blobReadWriteToken()) {
    // Build the reference set first: a blob used by an EntryMedia or PrivateFootage row
    // (or an Entry video URL) is never deleted, whatever folder it is in.
    const media = await prisma.entryMedia.findMany({ select: { blobPath: true } });
    const footage = await prisma.privateFootage.findMany({ select: { blobPath: true } });
    const entries = await prisma.entry.findMany({ select: { videoUrl: true } });
    const referenced = new Set<string>();
    for (const ref of [...media.map((r) => r.blobPath), ...footage.map((r) => r.blobPath), ...entries.map((r) => r.videoUrl)]) {
      const pathname = blobReferencePath(ref);
      if (pathname) referenced.add(pathname);
    }
    // Private originals only. The URL was never public. Unreferenced intake is deleted after 24 hours.
    for (const pathname of abandonedWaveBlobPaths(await listBlobPages("waves/"), referenced, now)) {
      const outcome = await deletePrivateBlob(pathname);
      if (outcome === "deleted" || outcome === "missing") blobs += 1;
      else recordBlobDeleteFailure(pathname);
    }
    for (const pathname of orphanedEntryBlobPaths(await listBlobPages("entries/"), referenced, now)) {
      const outcome = await deletePrivateBlob(pathname);
      if (outcome === "deleted" || outcome === "missing") blobs += 1;
      else recordBlobDeleteFailure(pathname);
    }
  }

  // Pacote nº 4 instr. 5 and 9: daily recompute of the public log and its four alerts (never throws).
  const ips = await purgeExpiredIpHits(now);
  const aligned = await alignOriginalRetentionToSeasonAudit(prisma);
  const originals = await purgeExpiredPrivateFootage(prisma, now);
  const constitution = await recordConstitutionHash();
  const sealed = await encryptStoredBirthDates().catch(() => 0);
  const spend = await alertIfSpendHigh(now).catch(() => ({ uploads: 0, passkeys: 0, alerted: false }));
  const log = await monitorLogDaily();
  return Response.json({ ok: true, consents: consents.count, outbox: outbox.count, accounts, blobs, ips, aligned, originals, constitution, sealed, spend, log });
}
