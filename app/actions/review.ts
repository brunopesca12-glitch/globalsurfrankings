"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { removalReasonText } from "@/lib/removal-reasons";

export type FlagState = { error: string | null; sent: boolean };

async function requireUser() {
  const session = await auth();
  if (!session?.user) return null;
  return session.user;
}

async function requireAdmin() {
  const user = await requireUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}

export async function flagPublished(_prev: FlagState, formData: FormData): Promise<FlagState> {
  const user = await requireUser();
  if (!user) return { error: "Sign in to report a wave.", sent: false };
  const note = removalReasonText(String(formData.get("reason") ?? ""));
  if (!note) return { error: "Choose a reason.", sent: false };
  let entryId = String(formData.get("entryId") ?? "");
  const ballotId = String(formData.get("ballotId") ?? "");
  if (ballotId) {
    const ballot = await prisma.ballot.findFirst({
      where: { id: ballotId, userId: user.id },
      select: { entryId: true },
    });
    if (!ballot) return { error: "That wave is not in your comparisons.", sent: false };
    entryId = ballot.entryId;
  }
  const entry = await prisma.entry.findUnique({ where: { id: entryId }, select: { id: true } });
  if (!entry) return { error: "That wave is not on the site.", sent: false };
  const existing = await prisma.publicationFlag.findUnique({
    where: { entryId_userId: { entryId, userId: user.id } },
  });
  if (existing && !existing.resolvedAt) return { error: "You already reported this wave.", sent: false };
  if (existing) {
    await prisma.publicationFlag.update({
      where: { id: existing.id },
      data: { note, resolvedAt: null, createdAt: new Date() },
    });
  } else {
    await prisma.publicationFlag.create({ data: { entryId, userId: user.id, note } });
  }
  revalidatePath("/admin/review");
  revalidatePath(`/videos/${entryId}`);
  return { error: null, sent: true };
}

export async function clearReview(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/sign-in");
  const entryId = String(formData.get("entryId") ?? "");
  const entry = await prisma.entry.findUnique({ where: { id: entryId }, select: { modalityNote: true } });
  if (!entry) redirect("/admin/review?error=missing");
  const note = entry.modalityNote.includes("Cleared.")
    ? entry.modalityNote
    : `${entry.modalityNote} Cleared.`.trim();
  await prisma.entry.update({
    where: { id: entryId },
    data: { reviewStatus: "CLEAR", modalityNote: note },
  });
  revalidatePath("/admin/review");
  revalidatePath("/my-waves");
  revalidatePath(`/videos/${entryId}`);
  redirect("/admin/review?saved=cleared");
}

export async function dismissFlag(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/sign-in");
  const flagId = String(formData.get("flagId") ?? "");
  await prisma.publicationFlag.update({ where: { id: flagId }, data: { resolvedAt: new Date() } }).catch(() => undefined);
  revalidatePath("/admin/review");
  redirect("/admin/review?saved=flag");
}

export async function removeEntry(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/sign-in");
  const entryId = String(formData.get("entryId") ?? "");
  const reason = removalReasonText(String(formData.get("reason") ?? ""));
  if (!reason) redirect("/admin/review?error=reason");
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: { status: true, placement: { select: { id: true } } },
  });
  if (!entry || entry.status === "REMOVED") redirect("/admin/review?error=missing");
  const placed = entry.status === "PLACED" || entry.placement != null;
  await prisma.$transaction(async (tx) => {
    await tx.entryRemoval.create({ data: { entryId, removedById: admin.id, reason } });
    if (placed) {
      if (entry.placement) await tx.placement.delete({ where: { id: entry.placement.id } });
      await tx.entry.update({ where: { id: entryId }, data: { status: "REMOVED" } });
    } else {
      await tx.entry.delete({ where: { id: entryId } });
    }
  });
  revalidatePath("/admin/review");
  revalidatePath("/my-waves");
  revalidatePath("/videos");
  revalidatePath("/ranking");
  redirect("/admin/review?saved=removed");
}

export async function suspendFromReport(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/sign-in");
  const flagId = String(formData.get("flagId") ?? "");
  const flag = await prisma.publicationFlag.findUnique({
    where: { id: flagId },
    include: { entry: { include: { athlete: { include: { user: true } } } } },
  });
  if (!flag) redirect("/admin/review?error=missing");
  const { defenseWindowDays } = await import("@/lib/retention");
  const { sendConductNotice } = await import("@/lib/mailer");
  const due = new Date(Date.now() + defenseWindowDays() * 86_400_000);
  await prisma.user.update({
    where: { id: flag.entry.athlete.userId },
    data: {
      suspendedAt: new Date(),
      suspensionReason: "A report says this wave was seen before. The report is not a finding.",
    },
  });
  await prisma.conductCase.create({
    data: {
      userId: flag.entry.athlete.userId,
      entryId: flag.entryId,
      flagId: flag.id,
      status: "DEFENSE",
      defenseDueAt: due,
    },
  });
  const mailed = await sendConductNotice({
    apiKey: process.env.RESEND_API_KEY,
    to: flag.entry.athlete.user.email,
    name: flag.entry.athlete.user.name,
    due,
  });
  if (mailed.sent) {
    await prisma.conductCase.updateMany({
      where: { userId: flag.entry.athlete.userId, status: "DEFENSE", noticeSentAt: null },
      data: { noticeSentAt: new Date() },
    });
  }
  revalidatePath("/admin/review");
  revalidatePath("/admin/conduct");
  redirect("/admin/review?saved=suspended");
}
