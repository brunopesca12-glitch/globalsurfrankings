import { prisma } from "../lib/db";
import { dueFootageWhere } from "../lib/footage-hold";
import { loadHeldFootageIds } from "../lib/held-footage";

// PrivateFootage only. Entry.contentSha256 and Entry.publicSha256 stay so a purged original still blocks a re-entry.
// Waves in review, with an unresolved flag, or under an open conduct case stay.

const held = await loadHeldFootageIds();
const removed = await prisma.privateFootage.deleteMany({ where: dueFootageWhere(new Date(), held) });
process.stdout.write(`Removed ${removed.count} private original${removed.count === 1 ? "" : "s"}.\n`);
await prisma.$disconnect();
