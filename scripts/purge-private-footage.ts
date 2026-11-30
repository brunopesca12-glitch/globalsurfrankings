import { prisma } from "../lib/db";

const removed = await prisma.privateFootage.deleteMany({ where: { retainUntil: { lte: new Date() } } });
process.stdout.write(`Removed ${removed.count} private original${removed.count === 1 ? "" : "s"}.\n`);
await prisma.$disconnect();
