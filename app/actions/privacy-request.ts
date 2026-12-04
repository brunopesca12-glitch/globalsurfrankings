"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { eraseAccount } from "@/lib/erasure";
import { sendPlainEmail } from "@/lib/mailer";

export type RequestState = { error: string | null; sent: boolean };

export async function requestDataRights(_prev: RequestState, formData: FormData): Promise<RequestState> {
  const session = await auth();
  if (!session?.user) return { error: "Sign in to make a request.", sent: false };
  const kind = String(formData.get("kind") ?? "");
  if (kind !== "DELETION" && kind !== "ACCESS" && kind !== "CORRECTION") {
    return { error: "Choose access, correction, or deletion.", sent: false };
  }
  const note = String(formData.get("note") ?? "").trim().slice(0, 2000);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, name: true } });
  if (!user) return { error: "Sign in to make a request.", sent: false };
  await prisma.dataRequest.create({ data: { userId: session.user.id, kind, note } });
  const mailed = await sendPlainEmail({
    apiKey: process.env.RESEND_API_KEY,
    to: user.email,
    subject: "GSR received your privacy request",
    text: [
      `${user.name},`,
      "",
      `We received your ${kind.toLowerCase()} request.`,
      "We will process it. This email confirms it was filed.",
      "",
      "GSR",
    ].join("\n"),
  });
  if (mailed.sent) {
    await prisma.dataRequest.updateMany({
      where: { userId: session.user.id, kind, emailSent: false },
      data: { emailSent: true },
    });
  }
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  revalidatePath("/admin/privacy");
  return { error: null, sent: true };
}

export async function resolveDataRequest(formData: FormData) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return redirectToSignIn(await getLocale());
  const id = String(formData.get("id") ?? "");
  const request = await prisma.dataRequest.findUnique({
    where: { id },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  if (!request || request.status === "DONE") redirect("/admin/privacy?saved=1");
  if (request.kind === "DELETION") {
    await sendPlainEmail({
      apiKey: process.env.RESEND_API_KEY,
      to: request.user.email,
      subject: "Your GSR account has been deleted",
      text: [
        `${request.user.name},`,
        "",
        "Your deletion request was carried out. Your videos, profile, email, and personal details are removed.",
        "Sealed vote hashes stay, without your name or id.",
        "",
        "GSR",
      ].join("\n"),
    });
    await eraseAccount(request.user.id);
    revalidatePath("/admin/privacy");
    redirect("/admin/privacy?saved=deleted");
  }
  await prisma.dataRequest.update({ where: { id }, data: { status: "DONE", resolvedAt: new Date() } });
  revalidatePath("/admin/privacy");
  redirect("/admin/privacy?saved=1");
}
