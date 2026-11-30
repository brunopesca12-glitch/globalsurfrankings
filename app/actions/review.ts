"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { annulEntryPlacement } from "@/lib/entry-removal";
import { parseRemovalRequest, removalRite } from "@/lib/removal-reasons";
import { ACCOUNT_ERASURE_DAYS, defenseWindowDays } from "@/lib/retention";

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
  const parsed = parseRemovalRequest(String(formData.get("reason") ?? ""), String(formData.get("detail") ?? ""));
  if (!parsed) return { error: "Choose a reason.", sent: false };
  const note = parsed.id === "other" ? `${parsed.label}: ${parsed.detail}` : parsed.label;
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
  const parsed = parseRemovalRequest(String(formData.get("reason") ?? ""), String(formData.get("detail") ?? ""));
  if (!parsed) redirect("/admin/review?error=reason");
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: {
      status: true,
      placement: { select: { id: true } },
      athlete: { select: { userId: true, user: { select: { email: true, name: true, locale: true } } } },
    },
  });
  if (!entry || entry.status === "REMOVED") redirect("/admin/review?error=missing");

  if (removalRite(parsed.id) === "defense") {
    const open = await prisma.conductCase.findFirst({
      where: { entryId, status: { in: ["OPEN", "DEFENSE"] } },
      select: { id: true },
    });
    if (open) redirect("/admin/review?saved=defense");
    const created = await prisma.conductCase.create({
      data: {
        userId: entry.athlete.userId,
        subjectUserId: entry.athlete.userId,
        entryId,
        status: "DEFENSE",
        defenseDueAt: null,
        charge: parsed.id,
        chargeDetail: parsed.detail,
      },
    });
    const { noticeOrigin, sendDefenseWindowNotice } = await import("@/lib/mailer");
    const { deliverConductNotice } = await import("@/lib/conduct-notice");
    const origin = noticeOrigin();
    const noticedAt = new Date();
    const due = new Date(noticedAt.getTime() + defenseWindowDays() * 86_400_000);
    const locale = entry.athlete.user.locale === "pt" ? "pt" : "en";
    const mailed = await sendDefenseWindowNotice({
      apiKey: process.env.RESEND_API_KEY,
      to: entry.athlete.user.email,
      name: entry.athlete.user.name,
      due,
      locale,
      ...(origin ? { defenseUrl: `${origin}${locale === "pt" ? "/pt/account/defense" : "/account/defense"}` } : {}),
    });
    if (mailed.sent) {
      await deliverConductNotice(created.id, noticedAt);
      await prisma.conductCase.updateMany({
        where: { id: created.id, noticeSentAt: null },
        data: { noticeSentAt: new Date() },
      });
    }
    revalidatePath("/admin/review");
    revalidatePath("/admin/conduct");
    revalidatePath("/account/defense");
    redirect("/admin/review?saved=defense");
  }

  await annulEntryPlacement({
    entryId,
    removedById: admin.id,
    reason: parsed.label,
    detail: parsed.detail,
  });
  const eraseAfter = new Date(Date.now() + ACCOUNT_ERASURE_DAYS * 86_400_000);
  await prisma.user.update({
    where: { id: entry.athlete.userId },
    data: {
      suspendedAt: new Date(),
      suspensionReason: (await import("@/lib/i18n")).copy("en").takedownSuspension,
    },
  });
  await prisma.accountErasure.upsert({
    where: { userId: entry.athlete.userId },
    create: { userId: entry.athlete.userId, eraseAfter, reason: parsed.label },
    update: { eraseAfter, reason: parsed.label },
  });
  const { noticeOrigin, sendDefenseWindowNotice } = await import("@/lib/mailer");
  const origin = noticeOrigin();
  const locale = entry.athlete.user.locale === "pt" ? "pt" : "en";
  await sendDefenseWindowNotice({
    apiKey: process.env.RESEND_API_KEY,
    to: entry.athlete.user.email,
    name: entry.athlete.user.name,
    due: eraseAfter,
    kind: "takedown",
    locale,
    ...(origin ? { defenseUrl: `${origin}${locale === "pt" ? "/pt/account" : "/account"}` } : {}),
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
  const { noticeOrigin, sendConductNotice } = await import("@/lib/mailer");
  const { deliverConductNotice } = await import("@/lib/conduct-notice");
  const noticedAt = new Date();
  const due = new Date(noticedAt.getTime() + defenseWindowDays() * 86_400_000);
  await prisma.user.update({
    where: { id: flag.entry.athlete.userId },
    data: {
      suspendedAt: new Date(),
      suspensionReason: "A report says this wave was seen before. The report is not a finding.",
    },
  });
  const created = await prisma.conductCase.create({
    data: {
      userId: flag.entry.athlete.userId,
      subjectUserId: flag.entry.athlete.userId,
      entryId: flag.entryId,
      flagId: flag.id,
      status: "DEFENSE",
      defenseDueAt: null,
    },
  });
  const origin = noticeOrigin();
  const locale = flag.entry.athlete.user.locale === "pt" ? "pt" : "en";
  const mailed = await sendConductNotice({
    apiKey: process.env.RESEND_API_KEY,
    to: flag.entry.athlete.user.email,
    name: flag.entry.athlete.user.name,
    due,
    locale,
    accountUrl: origin ? `${origin}${locale === "pt" ? "/pt/account/defense" : "/account/defense"}` : "",
  });
  if (mailed.sent) {
    await deliverConductNotice(created.id, noticedAt);
    await prisma.conductCase.updateMany({
      where: { id: created.id, noticeSentAt: null },
      data: { noticeSentAt: noticedAt },
    });
  }
  revalidatePath("/admin/review");
  revalidatePath("/admin/conduct");
  redirect("/admin/review?saved=suspended");
}
