"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { addOneYear } from "@/lib/ban";
import { auth } from "@/lib/auth";
import { requireAdminPasskey } from "@/lib/admin-session";
import { prisma } from "@/lib/db";
import { voidPlacedEntry } from "@/lib/fraud-void";
import { appendEvent } from "@/lib/public-log/append";

async function requireAdmin() {
  const session = await requireAdminPasskey();
  return session?.user ?? null;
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
  if (open.defenseDueAt.getTime() < Date.now()) return { error: "The defense window has closed.", sent: false };
  await prisma.conductCase.update({
    where: { id: open.id },
    data: { defenseText: text, defenseAt: new Date(), status: "DEFENSE" },
  });
  revalidatePath("/account/defense");
  revalidatePath("/admin/conduct");
  return { error: null, sent: true };
}

export async function decideConduct(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const caseId = String(formData.get("caseId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 2000);
  if ((decision !== "BAN" && decision !== "RESTORE") || reason.length < 2) {
    redirect("/admin/conduct?error=decision");
  }
  const row = await prisma.conductCase.findUnique({ where: { id: caseId } });
  if (!row || row.status === "DECIDED") redirect("/admin/conduct?error=decision");
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.conductCase.update({
      where: { id: caseId },
      data: {
        status: "DECIDED",
        decision,
        decisionReason: reason,
        decidedById: admin.id,
        decidedAt: now,
      },
    });
    if (decision === "BAN") {
      await tx.user.update({
        where: { id: row.userId },
        data: { bannedAt: now, bannedUntil: addOneYear(now), banReason: reason, suspendedAt: null },
      });
      await appendEvent(tx, "penalty", { stage: "ban", case: caseId });
      await appendEvent(tx, "decision", { case: caseId, decision: "BAN" });
    } else {
      await tx.user.update({
        where: { id: row.userId },
        data: { suspendedAt: null, suspensionReason: "" },
      });
      await appendEvent(tx, "decision", { case: caseId, decision: "RESTORE" });
    }
  });
  revalidatePath("/admin/conduct");
  revalidatePath("/account/defense");
  redirect("/admin/conduct?saved=decided");
}

/** Desk: proven fraud voids a placed wave, its points, and the affected weekly places. */
export async function voidPlacedWave(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const entryId = String(formData.get("entryId") ?? "").trim();
  const result = await voidPlacedEntry(entryId);
  if (!result.ok) redirect(`/admin/conduct?error=${result.error}`);
  revalidatePath("/admin/conduct");
  revalidatePath("/admin/review");
  revalidatePath("/ranking");
  revalidatePath("/waves");
  redirect("/admin/conduct?saved=voided");
}
