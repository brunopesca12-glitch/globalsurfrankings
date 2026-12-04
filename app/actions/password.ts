"use server";

import { hash } from "bcryptjs";
import { headers } from "next/headers";
import { z } from "zod";
import { publicOrigin } from "@/lib/auth-redirect";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { sendResetEmail } from "@/lib/mailer";
import { assessResetToken, hashResetToken, newResetToken } from "@/lib/password-reset";

export type ResetState = { error: string | null; notice: string | null };

async function siteOrigin(): Promise<string> {
  const headerList = await headers();
  return publicOrigin({
    forwardedHost: headerList.get("x-forwarded-host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
    host: headerList.get("host"),
    fallbackOrigin: process.env.AUTH_URL || "https://gsr.surf",
  });
}

export async function requestPasswordReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const t = copy(await getLocale());
  const parsed = z.string().trim().email().max(120).safeParse(formData.get("email"));
  if (!parsed.success) return { error: t.resetEmailInvalid, notice: null };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey?.trim()) return { error: t.resetNotConfigured, notice: null };

  const email = parsed.data.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { error: null, notice: t.resetSent };

  const issued = newResetToken();
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
    }),
  ]);

  const origin = await siteOrigin();
  const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(issued.token)}`;
  const mailed = await sendResetEmail({ apiKey, to: email, resetUrl });
  if (!mailed.sent) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash: issued.tokenHash } });
    if (mailed.reason === "not_configured") return { error: t.resetNotConfigured, notice: null };
    console.error("password reset send failed", { userId: user.id, errorType: mailed.errorType ?? mailed.reason });
    return { error: null, notice: t.resetSent };
  }
  return { error: null, notice: t.resetSent };
}

const nextPassword = z.object({
  token: z.string().trim().min(20).max(200),
  password: z.string().min(8).max(72),
  confirm: z.string().min(8).max(72),
});

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const t = copy(await getLocale());
  const parsed = nextPassword.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: t.resetShort, notice: null };
  if (parsed.data.password !== parsed.data.confirm) {
    return { error: t.resetMismatch, notice: null };
  }

  const tokenHash = hashResetToken(parsed.data.token);
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  const status = assessResetToken(row, new Date());
  if (status !== "ok" || !row) {
    return { error: t.resetExpired, notice: null };
  }

  const passwordHash = await hash(parsed.data.password, 10);
  const updated = await prisma.passwordResetToken.updateMany({
    where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (updated.count !== 1) {
    return { error: t.resetExpired, notice: null };
  }
  await prisma.user.update({ where: { id: row.userId }, data: { passwordHash } });
  return { error: null, notice: t.resetSaved };
}
