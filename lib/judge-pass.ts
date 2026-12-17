import { prisma } from "@/lib/db";

/**
 * Skip this open wave for this judge only. The pass is not a sealed ballot,
 * so it earns no credit and does not move the ranking. The same wave is not drawn again.
 */
export async function passConflictWave(userId: string, ballotId: string): Promise<"passed" | "missing"> {
  const ballot = await prisma.ballot.findFirst({
    where: { id: ballotId, userId, status: "OPEN" },
    select: { id: true, entryId: true },
  });
  if (!ballot) return "missing";
  await prisma.judgePass.upsert({
    where: { userId_entryId: { userId, entryId: ballot.entryId } },
    create: { userId, entryId: ballot.entryId },
    update: {},
  });
  await prisma.ballot.deleteMany({ where: { id: ballot.id, userId, status: "OPEN" } });
  return "passed";
}
