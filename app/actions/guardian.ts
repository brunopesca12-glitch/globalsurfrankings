"use server";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { guardiansOpen, readMinimumAge } from "@/lib/min-age";
import { auth } from "@/lib/auth";
import { publicOrigin } from "@/lib/auth-redirect";
import { prisma } from "@/lib/db";
import { deleteBlobTargets } from "@/lib/blob-object";
import { eraseAccount, footageBlobTargets } from "@/lib/erasure";
import {
  consentStatements,
  guardianManageNotice,
  licenseTextFor,
  renewalConsentFields,
  type ConsentLocale,
  assessStoredGuardianToken,
  guardianLicenseCoversEntry,
  validateGuardianConsentSubmission,
  consentPurgeAfter,
  guardianConsentFields,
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
import { guardianPageLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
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

function requireGuardianFlow() {
  if (!guardiansOpen(readMinimumAge())) notFound();
}

/** One email, two single-use links. A missed send is kept in the outbox. */
export async function sendGuardianConsentEmail(input: {
  userId: string;
  nickname: string;
  guardianEmail: string;
  band: "under-13" | "13-15" | "16-17";
}): Promise<"sent" | "outbox"> {
  if (!guardiansOpen(readMinimumAge())) return "outbox";
  const secret = guardianSecret();
  const accept = issueGuardianToken({ userId: input.userId, purpose: "ACCEPT", secret });
  const deletion = issueGuardianToken({ userId: input.userId, purpose: "DELETE", secret });
  const manage = issueGuardianToken({ userId: input.userId, purpose: "MANAGE", secret });
  await prisma.guardianToken.deleteMany({ where: { userId: input.userId, purpose: { in: ["ACCEPT", "DELETE"] }, usedAt: null } });
  await prisma.guardianToken.createMany({
    data: [
      { userId: input.userId, purpose: "ACCEPT", tokenHash: accept.tokenHash, expiresAt: accept.expiresAt },
      { userId: input.userId, purpose: "DELETE", tokenHash: deletion.tokenHash, expiresAt: deletion.expiresAt },
      { userId: input.userId, purpose: "MANAGE", tokenHash: manage.tokenHash, expiresAt: manage.expiresAt },
    ],
  });
  const origin = await siteOrigin();
  const letter = guardianConsentLetter({
    nickname: input.nickname,
    band: input.band,
    termsVersion: TERMS_VERSION,
    acceptUrl: `${origin}/guardian/accept?token=${encodeURIComponent(accept.token)}`,
    deleteUrl: `${origin}/guardian/delete?token=${encodeURIComponent(deletion.token)}`,
    manageUrl: `${origin}/guardian/manage?token=${encodeURIComponent(manage.token)}`,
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
        body: letter.text.replace(/token=[^\s]+/g, "token=redacted"),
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
  requireGuardianFlow();
  const locale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const token = String(formData.get("token") ?? "");
  const back = go(`/guardian/accept?token=${encodeURIComponent(token)}`);
  const headerList = await headers();
  const posted = validateGuardianConsentSubmission({
    pathname: headerList.get("x-gsr-pathname") || headerList.get("next-url") || headerList.get("referer") || "",
    locale: String(formData.get("consentLocale") ?? ""),
    version: String(formData.get("consentVersion") ?? ""),
    text: String(formData.get("consentText") ?? ""),
    hash: String(formData.get("consentHash") ?? ""),
  });
  if (!posted.ok) redirect(`${back}&error=consent-text`);
  if (!termsBoxChecked(formData.get("terms"))) redirect(`${back}&error=terms`);
  const guardianName = String(formData.get("guardianName") ?? "").trim();
  const relationship = String(formData.get("relationship") ?? "");
  const statements = ["account", "judges", "license", "closed", "record"] as const;
  if (guardianName.length < 2 || (relationship !== "parent" && relationship !== "guardian")) {
    redirect(`${back}&error=guardian`);
  }
  if (formData.get("adult") !== "on" || statements.some((key) => formData.get(key) !== "on")) {
    redirect(`${back}&error=consent`);
  }
  const consumed = await consumeGuardianToken(token, "ACCEPT");
  if (!consumed) redirect(`${back}&error=invalid`);

  const user = await prisma.user.findUnique({
    where: { id: consumed.row.userId },
    include: { guardian: true },
  });
  if (!user?.guardian || user.accountStatus !== "PENDING_GUARDIAN") redirect(`${back}&error=invalid`);
  const guardianId = user.guardian.id;

  if (posted.locale !== locale) redirect(`${back}&error=consent-text`);
  const ipAddress = requestClientIp(headerList.get("x-forwarded-for"));
  const userAgent = (headerList.get("user-agent") ?? "unknown").slice(0, 300);
  const acceptedAt = new Date();
  const shown = consentStatements(posted.locale);
  const choices = statements.map((key) => shown[key]).join("\n");
  const acceptance = guardianConsentFields({
    guardianEmail: user.guardian.email,
    guardianName,
    relationship,
    termsVersion: TERMS_VERSION,
    acceptedAt,
    ipAddress,
    userAgent,
  });
  const proof = {
    userId: user.id,
    guardianId: user.guardian.id,
    ...acceptance,
    subjectEmailHash: subjectEmailHash(user.email),
    signupBand: user.guardian.signupBand,
    consentTextHash: posted.hash,
    choices,
    licenseText: licenseTextFor(posted.locale),
    consentLocale: posted.locale,
    shownText: posted.text,
    purgeAfter: consentPurgeAfter(acceptedAt),
  };

  try {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.guardianToken.updateMany({
        where: { id: consumed.row.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (updated.count !== 1) throw new Error("USED");
      await tx.guardianConsent.create({ data: proof });
      await tx.guardian.update({
        where: { id: guardianId },
        data: { legalName: guardianName, relationship },
      });
      await tx.user.update({ where: { id: user.id }, data: { accountStatus: "ACTIVE", signedUpMinor: true } });
    });
  } catch {
    redirect(`${back}&error=invalid`);
  }
  redirect(go("/guardian/accept?done=1"));
}

export async function deleteMinorByGuardian(formData: FormData) {
  requireGuardianFlow();
  const locale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const token = String(formData.get("token") ?? "");
  const back = go(`/guardian/delete?token=${encodeURIComponent(token)}`);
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
  redirect(go("/guardian/delete?done=1"));
}

export async function resendGuardianLink(): Promise<void> {
  requireGuardianFlow();
  const locale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const session = await auth();
  if (!session?.user) redirect(go("/sign-in?callbackUrl=/guardian"));
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, accountStatus: true, guardian: { select: { email: true, signupBand: true } } },
  });
  if (!user || user.accountStatus !== "PENDING_GUARDIAN" || !user.guardian) redirect(go("/guardian"));
  const band = user.guardian.signupBand === "13-15" ? "13-15" : "16-17";
  const delivery = await sendGuardianConsentEmail({
    userId: user.id,
    nickname: user.name,
    guardianEmail: user.guardian.email,
    band,
  });
  redirect(go(delivery === "sent" ? "/guardian?sent=1" : "/guardian?held=1"));
}

async function manageUser(token: string) {
  const consumed = await consumeGuardianToken(token, "MANAGE");
  if (!consumed) return null;
  return prisma.user.findUnique({
    where: { id: consumed.row.userId },
    select: { id: true, athlete: { select: { id: true } } },
  });
}

/** Used and expired accept links are closed before the form is shown. */
export async function guardianAcceptLinkOpen(token: string): Promise<boolean> {
  const consumed = await consumeGuardianToken(token, "ACCEPT");
  if (!consumed) return false;
  const user = await prisma.user.findUnique({
    where: { id: consumed.row.userId },
    select: { accountStatus: true, guardian: { select: { id: true } } },
  });
  return Boolean(user?.guardian && user.accountStatus === "PENDING_GUARDIAN");
}

export async function guardianManageLicense(token: string): Promise<"current" | "renew" | "revoked" | "invalid"> {
  const user = await manageUser(token);
  if (!user) return "invalid";
  const latest = await prisma.guardianConsent.findFirst({
    where: { userId: user.id },
    orderBy: { acceptedAt: "desc" },
    select: { licenseVersion: true, revokedAt: true },
  });
  return guardianManageNotice(latest);
}

export async function renewGuardianVideoLicense(formData: FormData) {
  requireGuardianFlow();
  const locale: ConsentLocale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const token = String(formData.get("token") ?? "");
  const back = go(`/guardian/manage?token=${encodeURIComponent(token)}`);
  const headerList = await headers();
  const posted = validateGuardianConsentSubmission({
    pathname: headerList.get("x-gsr-pathname") || headerList.get("next-url") || headerList.get("referer") || "",
    locale: String(formData.get("consentLocale") ?? ""),
    version: String(formData.get("consentVersion") ?? ""),
    text: String(formData.get("consentText") ?? ""),
    hash: String(formData.get("consentHash") ?? ""),
  });
  if (!posted.ok || posted.locale !== locale) redirect(`${back}&error=consent-text`);
  if (formData.get("license") !== "on") redirect(`${back}&error=license`);
  const user = await manageUser(token);
  if (!user) redirect(`${back}&error=invalid`);
  const previous = await prisma.guardianConsent.findFirst({
    where: { userId: user.id, revokedAt: null },
    orderBy: { acceptedAt: "desc" },
  });
  if (!previous) redirect(`${back}&error=invalid`);
  if (guardianLicenseCoversEntry(previous.licenseVersion)) redirect(`${back}&done=licensed`);
  const renewed = renewalConsentFields(locale);
  await prisma.guardianConsent.create({
    data: {
      userId: user.id,
      guardianId: previous.guardianId,
      guardianEmail: previous.guardianEmail,
      termsVersion: previous.termsVersion,
      acceptedAt: new Date(),
      ipAddress: requestClientIp(headerList.get("x-forwarded-for")),
      userAgent: (headerList.get("user-agent") ?? "unknown").slice(0, 300),
      subjectEmailHash: previous.subjectEmailHash,
      signupBand: previous.signupBand,
      guardianName: previous.guardianName,
      relationship: previous.relationship,
      ...renewed,
      purgeAfter: consentPurgeAfter(new Date()),
    },
  });
  redirect(`${back}&done=licensed`);
}

export async function revokeGuardianConsent(formData: FormData) {
  requireGuardianFlow();
  const locale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const token = String(formData.get("token") ?? "");
  const back = go(`/guardian/manage?token=${encodeURIComponent(token)}`);
  const user = await manageUser(token);
  if (!user) redirect(`${back}&error=invalid`);
  if (user.athlete) {
    const rows = await prisma.entry.findMany({
      where: { athleteId: user.athlete.id },
      select: {
        videoUrl: true,
        media: { select: { blobPath: true } },
        privateFootage: { select: { blobPath: true } },
      },
    });
    try {
      await deleteBlobTargets(footageBlobTargets(rows));
    } catch {
      redirect(`${back}&error=blob`);
    }
  }
  await prisma.guardianConsent.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await prisma.user.update({ where: { id: user.id }, data: { accountStatus: "PENDING_GUARDIAN" } });
  if (user.athlete) await prisma.entry.deleteMany({ where: { athleteId: user.athlete.id } });
  redirect(`${back}&done=revoked`);
}

export async function deleteByGuardianManage(formData: FormData) {
  requireGuardianFlow();
  const locale = await guardianPageLocale();
  const go = (path: string) => keepPtPath(path, locale);
  const token = String(formData.get("token") ?? "");
  const back = go(`/guardian/manage?token=${encodeURIComponent(token)}`);
  if (formData.get("confirm") !== "yes") redirect(`${back}&error=confirm`);
  const user = await manageUser(token);
  if (!user) redirect(`${back}&error=invalid`);
  await eraseAccount(user.id);
  redirect(go("/guardian/delete?done=1"));
}
