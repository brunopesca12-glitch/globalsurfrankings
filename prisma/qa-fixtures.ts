import { birthIsoForAge, saoPauloToday } from "../lib/age";
import { readMinimumAge, type MinimumAge } from "../lib/min-age";
import {
  consentPurgeAfter,
  consentText,
  consentTextHash,
  hashGuardianToken,
  subjectEmailHash,
} from "../lib/guardian";
import { TERMS_VERSION } from "../lib/legal";
import { appNow } from "../lib/qa-clock";
import type { PrismaClient } from "@prisma/client";

export const QA_PENDING_EMAIL = "qa.pending@gsr.surf";
export const QA_ACCEPTED_EMAIL = "qa.accepted@gsr.surf";
export const QA_GUARDIAN_EMAIL = "qa.guardian@gsr.surf";

/** Stable links for the seeded pending account. Not a password. */
export const QA_ACCEPT_TOKEN = "qa-pending-accept";
export const QA_DELETE_TOKEN = "qa-pending-delete";
export const QA_MANAGE_TOKEN = "qa-pending-manage";
export const QA_ACCEPTED_MANAGE_TOKEN = "qa-accepted-manage";

/** The 15- and 17-year-old fixtures exist only while the floor is 13. */
export function qaFixturePlan(minAge: MinimumAge = readMinimumAge()): { create: boolean; lines: string[] } {
  if (minAge !== 18) return { create: true, lines: [] };
  return {
    create: false,
    lines: [
      `Skipped ${QA_PENDING_EMAIL}: age 15, pending guardian. No account and no guardian row.`,
      `Skipped ${QA_ACCEPTED_EMAIL}: age 17, accepted consent. No account, no judge duty, and no guardian row.`,
    ],
  };
}

export async function seedQaMinors(prisma: PrismaClient, passwordHash: string): Promise<void> {
  const plan = qaFixturePlan();
  if (!plan.create) {
    for (const line of plan.lines) console.log(line);
    return;
  }
  const today = saoPauloToday();
  const now = appNow();
  const birth15 = birthIsoForAge(15, today);
  const birth17 = birthIsoForAge(17, today);
  const acceptUntil = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const deleteUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const manageUntil = consentPurgeAfter(now);

  const pending = await prisma.user.create({
    data: {
      email: QA_PENDING_EMAIL,
      name: "Reef",
      passwordHash,
      role: "ATHLETE",
      accountStatus: "PENDING_GUARDIAN",
      birthDate: new Date(`${birth15}T00:00:00.000Z`),
      signedUpMinor: true,
      judgeNamePublic: false,
      minorAcknowledgedAt: now,
      guardian: { create: { email: QA_GUARDIAN_EMAIL, signupBand: "13-15" } },
      guardianTokens: {
        create: [
          { purpose: "ACCEPT", tokenHash: hashGuardianToken(QA_ACCEPT_TOKEN), expiresAt: acceptUntil },
          { purpose: "DELETE", tokenHash: hashGuardianToken(QA_DELETE_TOKEN), expiresAt: deleteUntil },
          { purpose: "MANAGE", tokenHash: hashGuardianToken(QA_MANAGE_TOKEN), expiresAt: manageUntil },
        ],
      },
    },
  });

  const accepted = await prisma.user.create({
    data: {
      email: QA_ACCEPTED_EMAIL,
      name: "Lina",
      passwordHash,
      role: "ATHLETE",
      accountStatus: "ACTIVE",
      birthDate: new Date(`${birth17}T00:00:00.000Z`),
      signedUpMinor: true,
      publicOptIn: false,
      judgeNamePublic: false,
      minorAcknowledgedAt: now,
      guardian: {
        create: { email: QA_GUARDIAN_EMAIL, signupBand: "16-17", legalName: "QA Guardian", relationship: "parent" },
      },
      athlete: {
        create: {
          displayName: "Lina",
          slug: "qa-accepted",
          sex: "W",
          birthDate: new Date(`${birth17}T00:00:00.000Z`),
          country: "BR",
          verification: "VERIFIED",
          hashtags: [],
          judgingDutyCurrent: true,
        },
      },
      guardianTokens: {
        create: [{ purpose: "MANAGE", tokenHash: hashGuardianToken(QA_ACCEPTED_MANAGE_TOKEN), expiresAt: manageUntil }],
      },
    },
    include: { guardian: true },
  });

  await prisma.guardianConsent.create({
    data: {
      userId: accepted.id,
      guardianId: accepted.guardian!.id,
      guardianEmail: QA_GUARDIAN_EMAIL,
      termsVersion: TERMS_VERSION,
      acceptedAt: now,
      ipAddress: "203.0.113.15",
      userAgent: "qa-harness",
      subjectEmailHash: subjectEmailHash(QA_ACCEPTED_EMAIL),
      signupBand: "16-17",
      consentTextHash: consentTextHash(consentText()),
      choices: consentText(),
      guardianName: "QA Guardian",
      relationship: "parent",
      purgeAfter: consentPurgeAfter(now),
    },
  });

  void pending;
}
