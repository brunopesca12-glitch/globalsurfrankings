/**
 * Idempotent backfill of contentSha256 and frameHashes for entries that lack them.
 * Recomputes from the stored video (private original, then public copy). Never invents hashes.
 * Lists entries whose video was already deleted by retention.
 */
import { prisma } from "../lib/db";
import { hashesComplete } from "../lib/wave-fingerprint";
import { recomputeEntryHashes } from "../lib/recompute-hashes";

async function counts() {
  const total = await prisma.entry.count();
  const missingHash = await prisma.entry.count({
    where: { OR: [{ contentSha256: null }, { frameHashes: { equals: [] } }] },
  });
  return { total, missingHash };
}

async function main() {
  const before = await counts();
  console.log(`before: entries=${before.total} missingFingerprint=${before.missingHash}`);

  const rows = await prisma.entry.findMany({
    where: { OR: [{ contentSha256: null }, { frameHashes: { equals: [] } }] },
    select: { id: true, contentSha256: true, frameHashes: true },
    orderBy: { createdAt: "asc" },
  });

  let updated = 0;
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const row of rows) {
    if (row.contentSha256 && hashesComplete(row.frameHashes)) continue;
    const result = await recomputeEntryHashes(row.id);
    if (result.ok) {
      updated += 1;
      continue;
    }
    if (result.reason === "video-deleted") deleted.push(row.id);
    else failed.push(`${row.id}:${result.reason ?? "unknown"}`);
  }

  const after = await counts();
  console.log(`updated=${updated}`);
  console.log(`video already deleted (${deleted.length}): ${deleted.join(", ") || "none"}`);
  console.log(`could not recompute (${failed.length}): ${failed.join(", ") || "none"}`);
  console.log(`after: entries=${after.total} missingFingerprint=${after.missingHash}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
