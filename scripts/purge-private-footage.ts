import { PrismaClient } from "@prisma/client";
import { purgeExpiredPrivateFootage } from "../lib/footage-purge";
import { assertSeedAllowed } from "../prisma/seed-guard";

// PrivateFootage only. Entry.contentSha256 and Entry.publicSha256 stay so a purged original still blocks a re-entry.
// The same local-only guard as the seed. Production is always refused. There is no bypass.

assertSeedAllowed();

async function main() {
  const prisma = new PrismaClient();
  try {
    const removed = await purgeExpiredPrivateFootage(prisma);
    process.stdout.write(`Removed ${removed} private original${removed === 1 ? "" : "s"}.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "purge failed";
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgresql://redacted"));
  process.exit(1);
});
