import { prisma } from "../lib/db";

// PrivateFootage only. Entry.contentSha256 and Entry.publicSha256 stay so a purged original still blocks a re-entry.

const removed = await prisma.privateFootage.deleteMany({ where: { retainUntil: { lte: new Date() } } });
process.stdout.write(`Removed ${removed.count} private original${removed.count === 1 ? "" : "s"}.\n`);
await prisma.$disconnect();
