"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { publicOrigin } from "@/lib/auth-redirect";
import { prisma } from "@/lib/db";
import { eraseAccount } from "@/lib/erasure";
import {
  assessStoredGuardianToken,
  guardianConsentLetter,
  guardianSecret,
  hashGuardianToken,
  issueGuardianToken,
  requestClientIp,
  subjectEmailHash,
  verifyGuardianToken,
  type GuardianPurpose,
} from "@/lib/guardian";
import { TERMS_VERSION, termsBoxChecked } from "@/lib/legal";
import { sendPlainEmail } from "@/lib/mailer";
import { emailDeliveryPlan } from "@/lib/outbox";

async function siteOrigin(): Promise<string> {
  const headerList = await headers();
  return publicOrigin({
    forwardedHost: headerList.get("x-forwarded-host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
    host: headerList.get("host"),
    fallbackOrigin: process.env.AUTH_URL || "https://gsr.surf",
  });
}

/** One email, two single-use links. A missed send is kept in the outbox. */
export async function sendGuardianConsentEmail(input: {
  userId: string;
  nickname: string;
  guardianEmail: string;
  band: "13-15" | "16-17";
}): Promise<"sent" | "outbox"> {
  const secret = guardianSecret();
  const accept = issueGuardianToken({ userId: input.userId, purpose: "ACCEPT", secret });
  const deletion = issueGuardianToken({ userId: input.userId, purpose: "DELETE", secret });
  await prisma.guardianToken.createMany({
    data: [
      { userId: input.userId, purpose: "ACCEPT", tokenHash: accept.tokenHash, expiresAt: accept.expiresAt },
      { userId: input.userId, purpose: "DELETE", tokenHash: deletion.tokenHash, expiresAt: deletion.expiresAt },
    ],
  });
  const origin = await siteOrigin();
  const letter = guardianConsentLetter({
    nickname: input.nickname,
    band: input.band,
    termsVersion: TERMS_VERSION,
    acceptUrl: `${origin}/guardian/accept?token=${encodeURIComponent(accept.token)}`,
    deleteUrl: `${origin}/guardian/delete?token=${encodeURIComponent(deletion.token)}`,
  });
  const mailed = await sendPlainEmail({
    apiKey: process.env.RESEND_API_KEY,
    to: input.guardianEmail,
    subject: letter.subject,
    text: letter.text,
  });
  const plan = emailDeliveryPlan(mailed.sent ? { sent: true } : { sent: false, reason: mailed.reason });
  if (plan === "outbox") {
    await prisma.emailOutbox.create({
      data: {
        toEmail: input.guardianEmail,
        subject: letter.subject,
        body: letter.text,
        kind: "guardian-consent",
        lastError: mailed.sent ? "" : mailed.reason,
      },
    });
  }
  return plan;
}

async function consumeGuardianToken(token: string, purpose: GuardianPurpose) {
  const verdict = verifyGuardianToken(token, guardianSecret());
  if (!verdict.ok || verdict.payload.purpose !== purpose) return null;
  const row = await prisma.guardianToken.findUnique({ where: { tokenHash: hashGuardianToken(token) } });
  const status = assessStoredGuardianToken(row, verdict.payload, new Date());
  if (status !== "ok" || !row) return null;
  return { row, payload: verdict.payload };
}

export async function acceptGuardianConsent(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const back = `/guardian/accept?token=${encodeURIComponent(token)}`;
  if (!termsBoxChecked(formData.get("terms"))) redirect(`${back}&error=terms`);
  const consumed = await consumeGuardianToken(token, "ACCEPT");
  if (!consumed) redirect(`${back}&error=invalid`);

  const user = await prisma.user.findUnique({
    where: { id: consumed.row.userId },
    include: { guardian: true },
  });
  if (!user?.guardian || user.accountStatus !== "PENDING_GUARDIAN") redirect(`${back}&error=invalid`);

  const headerList = await headers();
  const ipAddress = requestClientIp(headerList.get("x-forwarded-for"));
  const userAgent = (headerList.get("user-agent") ?? "unknown").slice(0, 300);
  const proof = {
    userId: user.id,
    guardianId: user.guardian.id,
    guardianEmail: user.guardian.email,
    termsVersion: TERMS_VERSION,
    acceptedAt: new Date(),
    ipAddress,
    userAgent,
    subjectEmailHash: subjectEmailHash(user.email),
    signupBand: user.guardian.signupBand,
  };

  try {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.guardianToken.updateMany({
        where: { id: consumed.row.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (updated.count !== 1) throw new Error("USED");
      await tx.guardianConsent.create({ data: proof });
      await tx.user.update({ where: { id: user.id }, data: { accountStatus: "ACTIVE" } });
    });
  } catch {
    redirect(`${back}&error=invalid`);
  }
  redirect("/guardian/accept?done=1");
}

export async function deleteMinorByGuardian(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const back = `/guardian/delete?token=${encodeURIComponent(token)}`;
  if (formData.get("confirm") !== "yes") redirect(`${back}&error=confirm`);
  const consumed = await consumeGuardianToken(token, "DELETE");
  if (!consumed) redirect(`${back}&error=invalid`);
  const user = await prisma.user.findUnique({ where: { id: consumed.row.userId }, select: { id: true } });
  if (!user) redirect(`${back}&error=invalid`);

  const updated = await prisma.guardianToken.updateMany({
    where: { id: consumed.row.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (updated.count !== 1) redirect(`${back}&error=invalid`);
  await eraseAccount(user.id);
  redirect("/guardian/delete?done=1");
}
