import { prisma } from "@/lib/db";

/** True when the signed-in person still needs the first-access second step. */
export async function needsFirstAccess(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      birthDate: true,
      birthDateEnc: true,
      athlete: { select: { homeBreak: true, sex: true, country: true } },
    },
  });
  if (!user) return false;
  if (user.role === "ADMIN") return false;
  if (!user.birthDate && !user.birthDateEnc) return true;
  if (!user.athlete) return true;
  return false;
}
