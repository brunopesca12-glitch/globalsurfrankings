"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { COLLEGE_SEAT_LABEL, isManualCollege } from "@/lib/tribunal";
import type { College } from "@/lib/median";

function isCollege(value: string): value is College {
  return value === "LEGENDS" || value === "PROFESSIONALS" || value === "CHAMBER" || value === "RANKED" || value === "PUBLIC";
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return null;
  return session;
}

export async function createInvite(formData: FormData) {
  const session = await requireAdmin();
  if (!session) return redirectToSignIn(await getLocale());
  const college = String(formData.get("college") ?? "");
  if (!isCollege(college)) redirect("/admin/judge?error=invite");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = randomBytes(18).toString("hex");
  await prisma.judgeInvite.create({
    data: {
      token,
      college,
      email: email.length > 0 ? email : null,
      note: `Seats the ${COLLEGE_SEAT_LABEL[college]}.`,
    },
  });
  revalidatePath("/admin/judge");
  redirect(`/admin/judge?invite=${token}`);
}

export async function setCollegeOverride(formData: FormData) {
  const session = await requireAdmin();
  if (!session) return redirectToSignIn(await getLocale());
  const userId = String(formData.get("userId") ?? "");
  const college = String(formData.get("college") ?? "");
  if (!userId) redirect("/admin/judge?error=override");
  await prisma.user.update({
    where: { id: userId },
    data: { collegeOverride: college === "auto" || !isCollege(college) ? null : college },
  });
  revalidatePath("/admin/judge");
  revalidatePath("/judge");
  redirect("/admin/judge?saved=1");
}

async function acceptInviteFor(userId: string, token: string) {
  const invite = await prisma.judgeInvite.findUnique({ where: { token } });
  if (!invite || invite.acceptedAt || (invite.expiresAt && invite.expiresAt < new Date())) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return false;
  if (invite.email && invite.email !== user.email) return false;
  const seated = await prisma.user.findUnique({
    where: { id: userId },
    select: { accountStatus: true },
  });
  if (!seated || seated.accountStatus === "PENDING_GUARDIAN") return false;
  await prisma.$transaction(async (tx) => {
    await tx.judgeInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date(), acceptedById: userId },
    });
    if (isManualCollege(invite.college)) {
      await tx.collegeSeat.upsert({
        where: { userId_college: { userId, college: invite.college } },
        create: { userId, college: invite.college },
        update: {},
      });
      return;
    }
    await tx.user.update({
      where: { id: userId },
      data: { collegeOverride: invite.college },
    });
  });
  return true;
}

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const session = await auth();
  if (!session?.user) redirect(`/invite/${token}`);
  const ok = await acceptInviteFor(session.user.id, token);
  if (!ok) redirect(`/invite/${token}?error=1`);
  redirect("/judge/welcome");
}

/** Invite signup no longer creates a password. The guest signs in, then accepts. */
export async function registerFromInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const locale = await getLocale();
  const signIn = locale === "pt" ? "/pt/sign-in" : "/sign-in";
  redirect(`${signIn}?callbackUrl=/invite/${encodeURIComponent(token)}`);
}
