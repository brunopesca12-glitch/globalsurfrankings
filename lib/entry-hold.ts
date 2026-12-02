import { prisma } from "@/lib/db";
import type { Prisma, PrismaClient } from "@prisma/client";

type HoldDb = Prisma.TransactionClient | PrismaClient;

/** Three sealed ballots on other people's waves release one of this surfer's waves. */
export const JUDGMENTS_PER_WAVE = 3;

/**
 * Oldest submissions release first.
 * Wave 0 needs 3 sealed ballots, wave 1 needs 6, and so on.
 * A sealed ballot is one judgment. The weekly draw of 8 is not this quota.
 */
export function waveHeldForJudging(index: number, sealedJudgments: number): boolean {
  if (index < 0) return true;
  return sealedJudgments < (index + 1) * JUDGMENTS_PER_WAVE;
}

/** Judgments still required before this wave, oldest first, leaves the hold. */
export function judgmentsStillRequired(index: number, sealedJudgments: number): number {
  if (index < 0) return JUDGMENTS_PER_WAVE;
  return Math.max(0, (index + 1) * JUDGMENTS_PER_WAVE - sealedJudgments);
}

/** The hold line goes to the judge home. /pt/judge redirects to /judge. */
export function judgingHoldHref(locale: "en" | "pt"): "/judge" | "/pt/judge" {
  return locale === "pt" ? "/pt/judge" : "/judge";
}

/** The my-waves label and countdown. Quorum copy stays in lib/receipt.ts. */
export function judgingHoldCopy(
  remaining: number,
  locale: "en" | "pt",
): { label: string | null; counter: string } {
  if (remaining <= 0) {
    return { label: null, counter: locale === "pt" ? "Sua onda entrou." : "Your wave is in." };
  }
  const label = locale === "pt" ? "Retida até julgar." : "Held until you judge.";
  const counter =
    remaining === 1
      ? locale === "pt"
        ? "Falta 1."
        : "1 left."
      : locale === "pt"
        ? `Faltam ${remaining}.`
        : `${remaining} left.`;
  return { label, counter };
}

export function heldSubmissionIds<T extends { id: string }>(
  submissionsOldestFirst: readonly T[],
  sealedJudgments: number,
): Set<string> {
  const held = new Set<string>();
  submissionsOldestFirst.forEach((entry, index) => {
    if (waveHeldForJudging(index, sealedJudgments)) held.add(entry.id);
  });
  return held;
}

/** Sealed ballots this person cast on someone else's wave. One ballot is one judgment. */
export async function sealedJudgmentCounts(db: HoldDb, userIds: readonly string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (userIds.length === 0) return counts;
  const sealed = await db.ballot.findMany({
    where: { userId: { in: [...userIds] }, status: "SEALED" },
    select: { userId: true, entry: { select: { athlete: { select: { userId: true } } } } },
  });
  for (const ballot of sealed) {
    if (ballot.entry.athlete.userId === ballot.userId) continue;
    counts.set(ballot.userId, (counts.get(ballot.userId) ?? 0) + 1);
  }
  return counts;
}

export async function judgingHoldByEntry(
  db: HoldDb,
  userId: string,
): Promise<Map<string, { held: boolean; remaining: number }>> {
  const [waves, counts] = await Promise.all([
    db.entry.findMany({
      where: { athlete: { userId }, status: { in: ["SUBMITTED", "PLACED"] } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    }),
    sealedJudgmentCounts(db, [userId]),
  ]);
  const sealed = counts.get(userId) ?? 0;
  const states = new Map<string, { held: boolean; remaining: number }>();
  waves.forEach((wave, index) => {
    const remaining = judgmentsStillRequired(index, sealed);
    states.set(wave.id, { held: remaining > 0, remaining });
  });
  return states;
}

export async function loadHeldSubmissionIds(db: HoldDb = prisma, userIds: readonly string[]): Promise<Set<string>> {
  const held = new Set<string>();
  if (userIds.length === 0) return held;
  const [waves, judgments] = await Promise.all([
    db.entry.findMany({
      where: { athlete: { userId: { in: [...userIds] } }, status: { in: ["SUBMITTED", "PLACED"] } },
      select: { id: true, athlete: { select: { userId: true } } },
      orderBy: { createdAt: "asc" },
    }),
    sealedJudgmentCounts(db, userIds),
  ]);
  const byUser = new Map<string, { id: string }[]>();
  for (const wave of waves) {
    const list = byUser.get(wave.athlete.userId) ?? [];
    list.push({ id: wave.id });
    byUser.set(wave.athlete.userId, list);
  }
  for (const [userId, list] of byUser) {
    for (const id of heldSubmissionIds(list, judgments.get(userId) ?? 0)) held.add(id);
  }
  return held;
}
