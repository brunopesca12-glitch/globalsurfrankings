"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { athleteAccess, followAllowed } from "@/lib/minor-privacy";

export async function toggleShaka(entryId: string): Promise<{ on: boolean; count: number } | null> {
  const session = await auth();
  if (!session?.user) return null;
  const entry = await prisma.entry.findFirst({
    where: { id: entryId, status: "PLACED" },
    select: { id: true },
  });
  if (!entry) return null;
  const existing = await prisma.shaka.findUnique({
    where: { userId_entryId: { userId: session.user.id, entryId } },
  });
  if (existing) {
    await prisma.shaka.delete({ where: { id: existing.id } });
  } else {
    await prisma.shaka.create({ data: { userId: session.user.id, entryId } });
  }
  const count = await prisma.shaka.count({ where: { entryId } });
  revalidatePath("/lineup");
  revalidatePath(`/videos/${entryId}`);
  return { on: !existing, count };
}

export async function toggleFollow(athleteId: string): Promise<{ on: boolean } | null> {
  const session = await auth();
  if (!session?.user) return null;
  const [viewer, athlete] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        accountStatus: true,
        birthDate: true,
        signedUpMinor: true,
        publicOptIn: true,
        athlete: { select: { birthDate: true } },
      },
    }),
    prisma.athlete.findUnique({
      where: { id: athleteId },
      select: {
        id: true,
        userId: true,
        birthDate: true,
        user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
      },
    }),
  ]);
  if (!athlete || athlete.userId === session.user.id || !viewer) return null;
  const viewerAccess = athleteAccess({
    birthDate: viewer.athlete?.birthDate ?? viewer.birthDate,
    accountStatus: viewer.accountStatus,
    signedUpMinor: viewer.signedUpMinor,
    publicOptIn: viewer.publicOptIn,
  });
  const targetAccess = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: athlete.user.accountStatus,
    signedUpMinor: athlete.user.signedUpMinor,
    publicOptIn: athlete.user.publicOptIn,
  });
  if (!followAllowed(viewerAccess, targetAccess)) return null;
  const existing = await prisma.follow.findUnique({
    where: { followerId_athleteId: { followerId: session.user.id, athleteId } },
  });
  if (existing) await prisma.follow.delete({ where: { id: existing.id } });
  else await prisma.follow.create({ data: { followerId: session.user.id, athleteId } });
  revalidatePath("/lineup");
  return { on: !existing };
}
