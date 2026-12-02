import { PrismaClient } from "@prisma/client";
import { assertSeedAllowed } from "../prisma/seed-guard";

// PrivateFootage only. Entry.contentSha256 and Entry.publicSha256 stay so a purged original still blocks a re-entry.
// The same local-only guard as the seed. Production is always refused. There is no bypass.

assertSeedAllowed();

const prisma = new PrismaClient();
const removed = await prisma.privateFootage.deleteMany({ where: { retainUntil: { lte: new Date() } } });
process.stdout.write(`Removed ${removed.count} private original${removed.count === 1 ? "" : "s"}.\n`);
await prisma.$disconnect();
