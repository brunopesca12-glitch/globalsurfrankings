import { prisma } from "@/lib/db";

/** True when this account must not judge. Checked before any watch-cookie proof. */
export async function judgingClosed(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { suspendedAt: true, bannedAt: true },
  });
  return !user || user.suspendedAt != null || user.bannedAt != null;
}
