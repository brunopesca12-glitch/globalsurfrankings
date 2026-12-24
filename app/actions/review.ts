"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { requireAdminPasskey } from "@/lib/admin-session";
import { deleteBlobTargets } from "@/lib/blob-object";
import { prisma } from "@/lib/db";
import { footageBlobTargets } from "@/lib/erasure";
import { scheduleEnvelope } from "@/lib/envelope-job";
import { appendEvent } from "@/lib/public-log/append";
import { hashesComplete } from "@/lib/wave-fingerprint";
import { backfillMissingWaveHashes, recomputeEntryHashes } from "@/lib/recompute-hashes";
import { reEnvelopeBatch } from "@/lib/re-envelope";
import { rememberReferenceFrames } from "@/lib/reference-frames";
import { judgingHasClosed } from "@/lib/iso-week";
import { PRIOR_PUBLICATION_ETHICS_NOTE, ethicsEmail } from "@/lib/ethics-alert";
import { sendPlainEmail } from "@/lib/mailer";
import { getLocale } from "@/lib/locale";

export type FlagState = { error: string | null; sent: boolean };

async function requireUser() {
  const session = await auth();
  if (!session?.user) return null;
  return session.user;
}

async function requireAdmin() {
  const session = await requireAdminPasskey();
  return session?.user ?? null;
}

export async function flagPublished(_prev: FlagState, formData: FormData): Promise<FlagState> {
  const user = await requireUser();
  if (!user) return { error: "Sign in to report a wave.", sent: false };
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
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
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    select: {
      id: true,
      theme: { select: { name: true } },
      athlete: { select: { user: { select: { email: true } } } },
    },
  });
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
  await prisma.entry.update({
    where: { id: entryId },
    data: { ethicsAlert: true, ethicsNote: PRIOR_PUBLICATION_ETHICS_NOTE },
  });
  const locale = await getLocale();
  const mail = ethicsEmail(locale, entry.theme.name);
  await sendPlainEmail({
    apiKey: process.env.RESEND_API_KEY,
    to: entry.athlete.user.email,
    subject: mail.subject,
    text: mail.text,
  }).catch(() => undefined);
  revalidatePath("/admin/review");
  revalidatePath("/my-waves");
  revalidatePath(`/waves/${entryId}`);
  return { error: null, sent: true };
}

function isRedirectError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("digest" in error)) return false;
  return String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}

export async function backfillMissingHashes() {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  try {
    const result = await backfillMissingWaveHashes({ limit: 25 });
    revalidatePath("/admin/review");
    redirect(`/admin/review?saved=hashes&updated=${result.updated}&missing=${result.afterMissing}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=hashes");
  }
}

export async function reEnvelopeNextBatch() {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  try {
    const result = await reEnvelopeBatch({ limit: 5 });
    revalidatePath("/admin/review");
    redirect(`/admin/review?saved=envelopes&updated=${result.processed.length}&missing=${result.remaining}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=envelopes");
  }
}

export async function clearReview(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const entryId = String(formData.get("entryId") ?? "");
  try {
    const entry = await prisma.entry.findUnique({
      where: { id: entryId },
      select: {
        modalityNote: true,
        athleteId: true,
        isoYear: true,
        isoWeek: true,
        contentSha256: true,
        frameHashes: true,
      },
    });
    if (!entry) redirect("/admin/review?error=missing");
    if (!entry.contentSha256 || !hashesComplete(entry.frameHashes)) {
      const recomputed = await recomputeEntryHashes(entryId);
      if (!recomputed.ok) redirect("/admin/review?error=hashes");
    }
    const note = entry.modalityNote.includes("Cleared.")
      ? entry.modalityNote
      : `${entry.modalityNote} Cleared.`.trim();
    const closed = judgingHasClosed(entry.isoYear, entry.isoWeek, new Date());
    await prisma.entry.update({
      where: { id: entryId },
      data: { reviewStatus: "CLEAR", modalityNote: note, ...(closed ? { holdReason: "REVIEW" } : {}) },
    });
    await rememberReferenceFrames(entry.athleteId, entryId).catch(() => undefined);
    // The desk cleared a held wave: the platform envelopes it now (lib/envelope-job.ts), after the response.
    scheduleEnvelope(entryId);
    revalidatePath("/admin/review");
    revalidatePath("/my-waves");
    revalidatePath(`/waves/${entryId}`);
    redirect("/admin/review?saved=cleared");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=failed");
  }
}

export async function dismissEthicsAlert(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const entryId = String(formData.get("entryId") ?? "");
  try {
    const entry = await prisma.entry.findUnique({
      where: { id: entryId },
      select: { id: true },
    });
    if (!entry) redirect("/admin/review?error=missing");
    await prisma.entry.update({
      where: { id: entryId },
      data: { ethicsAlert: false, ethicsNote: "" },
    });
    revalidatePath("/admin/review");
    revalidatePath("/my-waves");
    revalidatePath(`/waves/${entryId}`);
    redirect("/admin/review?saved=ethics");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=failed");
  }
}

export async function dismissFlag(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const flagId = String(formData.get("flagId") ?? "");
  try {
    await prisma.publicationFlag.update({ where: { id: flagId }, data: { resolvedAt: new Date() } }).catch(() => undefined);
    revalidatePath("/admin/review");
    redirect("/admin/review?saved=flag");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=failed");
  }
}

export async function removeEntry(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const entryId = String(formData.get("entryId") ?? "");
  try {
    const entry = await prisma.entry.findUnique({
      where: { id: entryId },
      select: {
        status: true,
        videoUrl: true,
        contentSha256: true,
        publicSha256: true,
        frameHashes: true,
        placement: { select: { id: true } },
        media: { select: { blobPath: true, envelopedPath: true } },
        privateFootage: { select: { blobPath: true } },
      },
    });
    if (!entry) redirect("/admin/review?error=missing");
    if (entry.status === "PLACED" || entry.placement) redirect("/admin/review?error=placed");
    try {
      await deleteBlobTargets(footageBlobTargets([entry]));
    } catch {
      redirect("/admin/review?error=blob");
    }
    await prisma.removedWaveFingerprint.create({
      data: {
        contentSha256: entry.contentSha256,
        publicSha256: entry.publicSha256,
        frameHashes: entry.frameHashes,
      },
    });
    await prisma.entry.delete({ where: { id: entryId } });
    revalidatePath("/admin/review");
    revalidatePath("/my-waves");
    revalidatePath("/waves");
    revalidatePath("/ranking");
    redirect("/admin/review?saved=removed");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    redirect("/admin/review?error=failed");
  }
}

export async function suspendFromReport(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return redirectToSignIn(await getLocale());
  const flagId = String(formData.get("flagId") ?? "");
  const flag = await prisma.publicationFlag.findUnique({
    where: { id: flagId },
    include: { entry: { include: { athlete: { include: { user: true } } } } },
  });
  if (!flag) redirect("/admin/review?error=missing");
  const { defenseWindowDays } = await import("@/lib/retention");
  const { sendConductNotice } = await import("@/lib/mailer");
  const due = new Date(Date.now() + defenseWindowDays() * 86_400_000);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: flag.entry.athlete.userId },
      data: {
        suspendedAt: new Date(),
        suspensionReason: "A report says this wave was seen before. The report is not a finding.",
      },
    });
    const opened = await tx.conductCase.create({
      data: {
        userId: flag.entry.athlete.userId,
        entryId: flag.entryId,
        flagId: flag.id,
        status: "DEFENSE",
        defenseDueAt: due,
      },
    });
    await appendEvent(tx, "penalty", { stage: "suspension", case: opened.id });
    await appendEvent(tx, "decision", { case: opened.id, decision: "SUSPEND" });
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
