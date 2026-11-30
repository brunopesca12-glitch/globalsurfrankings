"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { annulEntryPlacement, recordBanRemovals } from "@/lib/entry-removal";
import { decisionClaimed, planCaseClose } from "@/lib/footage-hold";
import { REMOVAL_REASONS, removalRite, type RemovalReasonId } from "@/lib/removal-reasons";
import { defenseDecisionAllowed } from "@/lib/retention";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return null;
  return session.user;
}

export async function submitDefense(_prev: { error: string | null; sent: boolean }, formData: FormData) {
  const session = await auth();
  if (!session?.user) return { error: "Sign in to send a defense.", sent: false };
  const text = String(formData.get("defense") ?? "").trim().slice(0, 4000);
  if (text.length < 2) return { error: "Write a short defense.", sent: false };
  const open = await prisma.conductCase.findFirst({
    where: { userId: session.user.id, status: { in: ["OPEN", "DEFENSE"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!open) return { error: "There is no open review on this account.", sent: false };
  if (open.defenseDueAt && open.defenseDueAt.getTime() < Date.now()) {
    return { error: "The defense window has closed.", sent: false };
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
  const subjectUserId = row.userId;
  if (!defenseDecisionAllowed(row)) redirect("/admin/conduct?error=window");
  const decidedAt = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    const claimed = await tx.conductCase.updateMany({
      where: { id: caseId, status: { in: ["OPEN", "DEFENSE"] } },
      data: {
        status: "DECIDED",
        decision,
        decisionReason: reason,
        decidedById: admin.id,
        decidedAt,
      },
    });
    if (!decisionClaimed(claimed.count)) return "already" as const;
    const entries = await tx.entry.findMany({
      where: { athlete: { userId: subjectUserId } },
      select: { id: true, contentSha256: true, publicSha256: true, frameHashes: true },
    });
    const plan = planCaseClose({ decision: decision === "BAN" ? "BAN" : "RESTORE", decidedAt, entries });
    const entryIds = entries.map((entry) => entry.id);
    if (decision === "BAN") {
      const charge = row.charge as RemovalReasonId;
      const reasonLabel =
        charge === "other" ? "Other" : charge === "wave-fraud" ? "Wave fraud" : charge === "multiple-account" ? "Multiple account" : row.charge || "BAN";
      await recordBanRemovals(tx, {
        rows: plan.removals,
        removedById: admin.id,
        reason: reasonLabel,
        detail: row.chargeDetail,
        decisionNote: reason,
      });
      if (entryIds.length > 0) {
        await tx.privateFootage.updateMany({ where: { entryId: { in: entryIds } }, data: { retainUntil: plan.retainUntil } });
        await tx.entryKeyframe.updateMany({ where: { entryId: { in: entryIds } }, data: { retainUntil: plan.retainUntil } });
      }
      await tx.user.update({
        where: { id: subjectUserId },
        data: { bannedAt: decidedAt, banReason: reason, suspendedAt: null },
      });
      if (row.entryId && (charge === "wave-fraud" || charge === "multiple-account" || charge === "other") && removalRite(charge) === "defense") {
        await annulEntryPlacement({
          entryId: row.entryId,
          removedById: admin.id,
          reason: reasonLabel,
          detail: row.chargeDetail,
          decisionNote: reason,
          skipLog: true,
        }, tx);
      }
    } else {
      if (entryIds.length > 0) {
        await tx.privateFootage.updateMany({ where: { entryId: { in: entryIds } }, data: { retainUntil: plan.retainUntil } });
        await tx.entryKeyframe.updateMany({ where: { entryId: { in: entryIds } }, data: { retainUntil: plan.retainUntil } });
      }
      await tx.user.update({
        where: { id: subjectUserId },
        data: { suspendedAt: null, suspensionReason: "" },
      });
    }
    return "decided" as const;
  });
  if (outcome === "already") redirect("/admin/conduct?saved=decided");
  if (decision === "BAN") {
    const person = await prisma.user.findUnique({
      where: { id: subjectUserId },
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
  }
  revalidatePath("/admin/conduct");
  revalidatePath("/account/defense");
  redirect("/admin/conduct?saved=decided");
}
