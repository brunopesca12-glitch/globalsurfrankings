/**
 * Idempotent backfill of contentSha256 and frameHashes for entries that lack them.
 * Recomputes from the stored video (private original, then public copy). Never invents hashes.
 * Lists entries whose video was already deleted by retention.
 */
import { prisma } from "../lib/db";
import { backfillMissingWaveHashes, countMissingWaveHashes } from "../lib/recompute-hashes";

async function main() {
  const total = await prisma.entry.count();
  const missingHash = await countMissingWaveHashes();
  console.log(`before: entries=${total} missingFingerprint=${missingHash}`);

  const result = await backfillMissingWaveHashes();

  console.log(`updated=${result.updated}`);
  console.log(
    `video already deleted (${result.missingFileIds.length}): ${result.missingFileIds.join(", ") || "none"}`,
  );
  console.log(
    `could not recompute (${result.failed.length}): ${
      result.failed.map((row) => `${row.id}:${row.reason}`).join(", ") || "none"
    }`,
  );
  const afterTotal = await prisma.entry.count();
  console.log(`after: entries=${afterTotal} missingFingerprint=${result.afterMissing}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
