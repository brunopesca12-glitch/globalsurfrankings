"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { annulEntryPlacement } from "@/lib/entry-removal";
import { REMOVAL_REASONS, removalRite, type RemovalReasonId } from "@/lib/removal-reasons";
import { copy } from "@/lib/i18n";
import { actionLocale } from "@/lib/locale";
import { defenseDecisionAllowed } from "@/lib/retention";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return null;
  return session.user;
}

export async function submitDefense(_prev: { error: string | null; sent: boolean }, formData: FormData) {
  const t = copy(await actionLocale());
  const session = await auth();
  if (!session?.user) return { error: t.defenseSignIn, sent: false };
  const text = String(formData.get("defense") ?? "").trim().slice(0, 4000);
  if (text.length < 2) return { error: t.defenseTooShort, sent: false };
  const open = await prisma.conductCase.findFirst({
    where: { userId: session.user.id, status: { in: ["OPEN", "DEFENSE"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!open) return { error: t.defenseNoReview, sent: false };
  if (open.defenseDueAt && open.defenseDueAt.getTime() < Date.now()) {
    return { error: t.defenseWindowClosed, sent: false };
  }
  const now = new Date();
  await prisma.conductCase.update({
    where: { id: open.id },
    data: {
      defenseText: text,
      defenseAt: now,
      status: "DEFENSE",
      noticeDeliveredAt: open.noticeDeliveredAt ?? now,
      defenseDueAt: open.defenseDueAt ?? new Date(now.getTime() + (await import("@/lib/retention")).defenseWindowDays() * 86_400_000),
    },
  });
  revalidatePath("/account/defense");
  revalidatePath("/admin/conduct");
  return { error: null, sent: true };
}

export async function decideConduct(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/sign-in");
  const caseId = String(formData.get("caseId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if ((decision !== "BAN" && decision !== "RESTORE") || reason.length < 2 || reason.length > 500) {
    redirect("/admin/conduct?error=decision");
  }
  const row = await prisma.conductCase.findUnique({ where: { id: caseId } });
  if (!row || row.status === "DECIDED" || row.status === "ARCHIVED" || !row.userId) redirect("/admin/conduct?error=decision");
  if (!defenseDecisionAllowed(row)) redirect("/admin/conduct?error=window");
  await prisma.conductCase.update({
    where: { id: caseId },
    data: {
      status: "DECIDED",
      decision,
      decisionReason: reason,
      decidedById: admin.id,
      decidedAt: new Date(),
    },
  });
  if (decision === "BAN") {
    await prisma.user.update({
      where: { id: row.userId },
      data: { bannedAt: new Date(), banReason: reason, suspendedAt: null },
    });
    const charge = row.charge as RemovalReasonId;
    if (row.entryId && (charge === "wave-fraud" || charge === "multiple-account" || charge === "other") && removalRite(charge) === "defense") {
      await annulEntryPlacement({
        entryId: row.entryId,
        removedById: admin.id,
        reason: charge === "other" ? "Other" : charge === "wave-fraud" ? "Wave fraud" : "Multiple account",
        detail: row.chargeDetail,
        decisionNote: reason,
      });
    }
    const person = await prisma.user.findUnique({
      where: { id: row.userId },
      select: { email: true, name: true, locale: true },
    });
    if (person) {
      const { noticeOrigin, sendBanDecisionNotice } = await import("@/lib/mailer");
      const origin = noticeOrigin();
      const locale = person.locale === "pt" ? "pt" : "en";
      const charge = REMOVAL_REASONS.find((item) => item.id === row.charge);
      await sendBanDecisionNotice({
        apiKey: process.env.RESEND_API_KEY,
        to: person.email,
        name: person.name,
        locale,
        chargeLabel: charge ? charge[locale] : "",
        decidedAt: new Date(),
        accountUrl: origin ? `${origin}${locale === "pt" ? "/pt/account" : "/account"}` : "",
      });
    }
  } else {
    await prisma.user.update({
      where: { id: row.userId },
      data: { suspendedAt: null, suspensionReason: "" },
    });
  }
  revalidatePath("/admin/conduct");
  revalidatePath("/account/defense");
  redirect("/admin/conduct?saved=decided");
}
