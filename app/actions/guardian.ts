"use server";

import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  assessStoredGuardianToken,
  guardianManageNotice,
  guardianSecret,
  hashGuardianToken,
  verifyGuardianToken,
  type GuardianPurpose,
} from "@/lib/guardian";

async function consumeGuardianToken(token: string, purpose: GuardianPurpose) {
  const verdict = verifyGuardianToken(token, guardianSecret());
  if (!verdict.ok || verdict.payload.purpose !== purpose) return null;
  const row = await prisma.guardianToken.findUnique({ where: { tokenHash: hashGuardianToken(token) } });
  const status = assessStoredGuardianToken(row, verdict.payload, new Date());
  if (status !== "ok" || !row) return null;
  return { row, payload: verdict.payload };
}

async function manageUser(token: string) {
  const consumed = await consumeGuardianToken(token, "MANAGE");
  if (!consumed) return null;
  return prisma.user.findUnique({
    where: { id: consumed.row.userId },
    select: { id: true, athlete: { select: { id: true } } },
  });
}

/** Guardian waiting is closed. These reads stay only so old callers do not reopen the flow. */
export async function guardianAcceptLinkOpen(token: string): Promise<boolean> {
  void token;
  return false;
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

export async function sendGuardianConsentEmail(input: {
  userId: string;
  nickname: string;
  guardianEmail: string;
  band: "under-13" | "13-15" | "16-17";
}): Promise<"sent" | "outbox"> {
  void input;
  return "outbox";
}

export async function acceptGuardianConsent(formData: FormData) {
  void formData;
  notFound();
}

export async function deleteMinorByGuardian(formData: FormData) {
  void formData;
  notFound();
}

export async function resendGuardianLink(): Promise<void> {
  notFound();
}

export async function renewGuardianVideoLicense(formData: FormData) {
  void formData;
  notFound();
}

export async function revokeGuardianConsent(formData: FormData) {
  void formData;
  notFound();
}

export async function deleteByGuardianManage(formData: FormData) {
  void formData;
  notFound();
}
