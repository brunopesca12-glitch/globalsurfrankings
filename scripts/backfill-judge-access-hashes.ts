/**
 * One-off, idempotent backfill of pseudonymous hashes on JudgeMinorVideoAccess.
 * Does nothing unless GSR_JUDGE_ACCESS_HMAC_SECRET is set. Do not point this at production
 * unless that secret is the one the app uses, and do not commit the secret.
 */
import { prisma } from "@/lib/db";
import { hashBackfillPatch } from "@/lib/judge-access-hmac";

async function main() {
  const secret = (process.env.GSR_JUDGE_ACCESS_HMAC_SECRET ?? "").trim();
  if (!secret) {
    console.log("GSR_JUDGE_ACCESS_HMAC_SECRET is unset. Backfill did nothing.");
    return;
  }
  const rows = await prisma.judgeMinorVideoAccess.findMany({
    where: { OR: [{ judgeHash: null }, { entryHash: null }] },
  });
  let updated = 0;
  for (const row of rows) {
    const patch = hashBackfillPatch(row, secret);
    if (!patch) continue;
    await prisma.judgeMinorVideoAccess.update({ where: { id: row.id }, data: patch });
    updated += 1;
  }
  console.log(`Backfill updated ${updated} judge-access rows.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
