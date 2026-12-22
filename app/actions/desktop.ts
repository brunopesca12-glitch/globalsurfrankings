"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { passConflictWave } from "@/lib/judge-pass";
import { getLocale } from "@/lib/locale";
import { undoStackPlacement } from "@/lib/judge-queue";

export type EmailStep = { step: "password" | "signup" | "invalid"; email: string };

const emailSchema = z.string().trim().email().max(120);

/** The judge door's first step. An existing email asks for a password; a new one opens sign-up. */
export async function lookupEmail(_prev: EmailStep, formData: FormData): Promise<EmailStep> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) return { step: "invalid", email };
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  return { step: existing ? "password" : "signup", email };
}

export async function finishPractice() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  await prisma.user
    .updateMany({ where: { id: session.user.id, judgeOnboardedAt: null }, data: { judgeOnboardedAt: new Date() } })
    .catch(() => undefined);
  redirect(locale === "pt" ? "/pt/judge" : "/judge");
}

export async function skipConflict(formData: FormData) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const ballotId = String(formData.get("ballotId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  if (reason === "does-not-fit") {
    const ballot = await prisma.ballot.findUnique({ where: { id: ballotId }, select: { entryId: true, userId: true } });
    if (ballot && ballot.userId === session.user.id) {
      await prisma.entry.update({
        where: { id: ballot.entryId },
        data: {
          reviewStatus: "PENDING_REVIEW",
          modalityNote: "Doesn't fit this modality",
        },
      });
    }
  }
  await passConflictWave(session.user.id, ballotId).catch(() => "missing" as const);
  redirect(locale === "pt" ? "/pt/judge" : "/judge");
}

export async function undoDesktop(formData: FormData) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const ballotId = String(formData.get("ballotId") ?? "");
  await undoStackPlacement(session.user.id, ballotId).catch(() => "rejected" as const);
  redirect(locale === "pt" ? "/pt/judge" : "/judge");
}
