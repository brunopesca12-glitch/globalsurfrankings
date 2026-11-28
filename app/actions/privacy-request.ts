"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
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
      "The desk will process it. This email confirms it was filed.",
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
  revalidatePath("/admin/privacy");
  return { error: null, sent: true };
}

export async function resolveDataRequest(formData: FormData) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") redirect("/sign-in");
  const id = String(formData.get("id") ?? "");
  await prisma.dataRequest.update({ where: { id }, data: { status: "DONE", resolvedAt: new Date() } }).catch(() => undefined);
  revalidatePath("/admin/privacy");
  redirect("/admin/privacy?saved=1");
}
