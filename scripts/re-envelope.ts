/**
 * Re-render envelopes from each wave's original upload.
 * Usage:
 *   npx tsx scripts/re-envelope.ts
 *   npx tsx scripts/re-envelope.ts --limit 5 --force
 *   npx tsx scripts/re-envelope.ts --entryIds id1,id2
 *
 * Repeat until remaining=0. Each call stays small so a serverless timeout is not needed.
 */
import { prisma } from "../lib/db";
import { parseReEnvelopeLimit, reEnvelopeBatch } from "../lib/re-envelope";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const limit = parseReEnvelopeLimit(arg("--limit") ?? 5);
  const force = process.argv.includes("--force");
  const rawIds = arg("--entryIds");
  const entryIds = rawIds ? rawIds.split(",").map((id) => id.trim()).filter(Boolean) : undefined;
  const result = await reEnvelopeBatch({ limit, entryIds, force });
  console.log(JSON.stringify(result, null, 2));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
