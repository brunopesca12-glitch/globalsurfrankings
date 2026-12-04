"use server";

import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { athleteAccess } from "@/lib/minor-privacy";

export async function finishOnboarding(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  await prisma.user.update({
    where: { id: session.user.id },
    data: { judgeOnboardedAt: new Date() },
  });
  revalidatePath("/judge");
  const next = String(formData.get("next") ?? "/judge");
  redirect(next === "/judge/ballot" ? "/judge/ballot" : "/judge");
}

export async function setJudgeNamePublic(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      birthDate: true,
      accountStatus: true,
      signedUpMinor: true,
      publicOptIn: true,
      athlete: { select: { birthDate: true } },
    },
  });
  const access = athleteAccess({
    birthDate: user?.athlete?.birthDate ?? user?.birthDate ?? null,
    accountStatus: user?.accountStatus ?? "ACTIVE",
    signedUpMinor: user?.signedUpMinor ?? false,
    publicOptIn: user?.publicOptIn ?? false,
  });
  await prisma.user.update({
    where: { id: session.user.id },
    data: { judgeNamePublic: access.judgeNamePublic && formData.get("public") === "yes" },
  });
  revalidatePath("/judge/history");
  redirect("/judge/history");
}
