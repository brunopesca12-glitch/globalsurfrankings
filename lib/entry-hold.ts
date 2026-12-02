import { SEASON_SLUGS } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { ageBand, saoPauloToday } from "@/lib/age";
import { entryVintage } from "@/lib/seasons";
import { canJudgeEntry, contestKey, dutyStatusLine, resolveCollege } from "@/lib/tribunal";
import type { Prisma, PrismaClient } from "@prisma/client";

type HoldDb = Prisma.TransactionClient | PrismaClient;

/** Three sealed ballots on other people's waves release one of this surfer's waves. */
export const JUDGMENTS_PER_WAVE = 3;

/**
 * Shown when this surfer has no wave they are allowed to judge.
 * The judges page still states the three-judgment hold with no empty-pool exception.
 * This sentence is the operator decision for that gap.
 */
export const NO_WAVES_RELEASED = {
  en: "There are no other waves to judge right now, so your wave is released.",
  pt: "Não há outras ondas para julgar agora, então sua onda foi liberada.",
} as const;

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

export type HoldState = { held: boolean; remaining: number; waived: boolean };

/**
 * Cap the judgments still owed by the waves this surfer can still seal.
 * `available` is that surfer's own pool. Other people's ballots do not change it.
 * An infinite pool leaves the three-judgment quota unchanged.
 */
export function holdStateForWave(index: number, sealedJudgments: number, available: number): HoldState {
  const raw = judgmentsStillRequired(index, sealedJudgments);
  const pool = Number.isFinite(available) ? Math.max(0, Math.floor(available)) : raw;
  const remaining = Math.min(raw, pool);
  return { held: remaining > 0, remaining, waived: raw > 0 && remaining === 0 };
}

/** Page-level duty. A wave that is still held wins over the empty-pool sentence. */
export function summarizeDuty(states: Iterable<HoldState>): { remaining: number; waived: boolean } {
  let remaining = 0;
  let waived = false;
  for (const state of states) {
    if (state.remaining > remaining) remaining = state.remaining;
    if (state.waived) waived = true;
  }
  if (remaining > 0) waived = false;
  return { remaining, waived };
}

/**
 * One sentence for /profile, /my-waves, and /judge.
 * An empty pool uses the release sentence. Otherwise the existing duty line.
 */
export function judgingDutyLine(
  input: { remaining: number; waived: boolean },
  locale: "en" | "pt",
): string {
  if (input.waived) return NO_WAVES_RELEASED[locale];
  return dutyStatusLine(input.remaining, locale);
}

/**
 * Header badge and the judge footer. While a hold is outstanding, the number is
 * the capped duty. Once that duty is clear, it is the open draw.
 */
export function agreedDutyPending(input: { remaining: number; waived: boolean; openBallots: number }): number {
  if (input.waived || input.remaining > 0) return input.remaining;
  return input.openBallots;
}

/** The my-waves label and countdown. Quorum copy stays in lib/receipt.ts. */
export function judgingHoldCopy(
  remaining: number,
  locale: "en" | "pt",
  waived = false,
): { label: string | null; counter: string } {
  if (waived) {
    return { label: null, counter: judgingDutyLine({ remaining: 0, waived: true }, locale) };
  }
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
  available = Number.POSITIVE_INFINITY,
): Set<string> {
  const held = new Set<string>();
  submissionsOldestFirst.forEach((entry, index) => {
    if (holdStateForWave(index, sealedJudgments, available).held) held.add(entry.id);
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
): Promise<Map<string, HoldState>> {
  const [waves, counts, available] = await Promise.all([
    db.entry.findMany({
      where: { athlete: { userId }, status: { in: ["SUBMITTED", "PLACED"] } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    }),
    sealedJudgmentCounts(db, [userId]),
    availableJudgeableCounts(db, [userId]),
  ]);
  return statesForWaves(waves, counts.get(userId) ?? 0, available.get(userId) ?? 0);
}

/** The surfer's capped duty, from the same states as the hold and the ranking filter. */
export async function judgingDutyForUser(
  db: HoldDb,
  userId: string,
): Promise<{ remaining: number; waived: boolean }> {
  const states = await judgingHoldByEntry(db, userId);
  return summarizeDuty(states.values());
}

export async function loadHeldSubmissionIds(db: HoldDb = prisma, userIds: readonly string[]): Promise<Set<string>> {
  const held = new Set<string>();
  if (userIds.length === 0) return held;
  const [waves, judgments, available] = await Promise.all([
    db.entry.findMany({
      where: { athlete: { userId: { in: [...userIds] } }, status: { in: ["SUBMITTED", "PLACED"] } },
      select: { id: true, athlete: { select: { userId: true } } },
      orderBy: { createdAt: "asc" },
    }),
    sealedJudgmentCounts(db, userIds),
    availableJudgeableCounts(db, userIds),
  ]);
  const byUser = new Map<string, { id: string }[]>();
  for (const wave of waves) {
    const list = byUser.get(wave.athlete.userId) ?? [];
    list.push({ id: wave.id });
    byUser.set(wave.athlete.userId, list);
  }
  for (const [userId, list] of byUser) {
    for (const id of heldSubmissionIds(list, judgments.get(userId) ?? 0, available.get(userId) ?? 0)) held.add(id);
  }
  return held;
}

function statesForWaves(
  waves: readonly { id: string }[],
  sealed: number,
  available: number,
): Map<string, HoldState> {
  const states = new Map<string, HoldState>();
  waves.forEach((wave, index) => {
    states.set(wave.id, holdStateForWave(index, sealed, available));
  });
  return states;
}

/**
 * Waves this user can still seal a ballot on.
 * Same contest filter as the queue (`canJudgeEntry`): not their own wave, and not
 * the modality-and-division they entered this season. A ballot someone else sealed
 * does not remove the wave from this count.
 */
async function availableJudgeableCounts(db: HoldDb, userIds: readonly string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const userId of userIds) counts.set(userId, 0);
  if (userIds.length === 0) return counts;

  const season = await db.season.findUnique({
    where: { vintage: entryVintage(saoPauloToday()) },
    select: { id: true },
  });
  if (!season) return counts;

  const [users, submitted, ownEntries, sealed] = await Promise.all([
    db.user.findMany({
      where: { id: { in: [...userIds] } },
      select: {
        id: true,
        role: true,
        accountStatus: true,
        collegeOverride: true,
        signedUpMinor: true,
        birthDate: true,
        seats: { select: { college: true } },
        athlete: { select: { id: true, birthDate: true } },
      },
    }),
    db.entry.findMany({
      where: {
        seasonId: season.id,
        status: "SUBMITTED",
        category: { in: ["OPEN", "MASTERS_40"] },
        theme: { slug: { in: [...SEASON_SLUGS] } },
      },
      select: { id: true, athleteId: true, themeId: true, category: true, sex: true },
    }),
    db.entry.findMany({
      where: { seasonId: season.id, athlete: { userId: { in: [...userIds] } } },
      select: {
        themeId: true,
        category: true,
        sex: true,
        athlete: { select: { userId: true } },
      },
    }),
    db.ballot.findMany({
      where: { userId: { in: [...userIds] }, status: "SEALED" },
      select: { userId: true, entryId: true },
    }),
  ]);

  const today = saoPauloToday();
  const forbiddenByUser = new Map<string, Set<string>>();
  const enteredByUser = new Set<string>();
  for (const entry of ownEntries) {
    enteredByUser.add(entry.athlete.userId);
    const keys = forbiddenByUser.get(entry.athlete.userId) ?? new Set<string>();
    keys.add(contestKey(entry));
    forbiddenByUser.set(entry.athlete.userId, keys);
  }
  const sealedByUser = new Map<string, Set<string>>();
  for (const ballot of sealed) {
    const ids = sealedByUser.get(ballot.userId) ?? new Set<string>();
    ids.add(ballot.entryId);
    sealedByUser.set(ballot.userId, ids);
  }

  for (const user of users) {
    if (!canBeGivenABallot(user, enteredByUser.has(user.id), today)) {
      counts.set(user.id, 0);
      continue;
    }
    const forbidden = forbiddenByUser.get(user.id) ?? new Set<string>();
    const alreadySealed = sealedByUser.get(user.id) ?? new Set<string>();
    let available = 0;
    for (const entry of submitted) {
      if (alreadySealed.has(entry.id)) continue;
      if (
        canJudgeEntry({
          judgeAthleteId: user.athlete?.id ?? null,
          entryAthleteId: entry.athleteId,
          contest: contestKey(entry),
          forbidden,
        })
      ) {
        available += 1;
      }
    }
    counts.set(user.id, available);
  }
  return counts;
}

function canBeGivenABallot(
  user: {
    role: "ATHLETE" | "ADMIN";
    accountStatus: string;
    collegeOverride: "CHAMBER" | "RANKED" | "ATHLETES" | "UPPER" | "PUBLIC" | null;
    signedUpMinor: boolean;
    birthDate: Date | null;
    seats: { college: string }[];
    athlete: { birthDate: Date } | null;
  },
  enteredThisSeason: boolean,
  today: string,
): boolean {
  if (user.accountStatus === "PENDING_GUARDIAN") return false;
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const minor =
    user.signedUpMinor || (birth != null && ageBand(birth.toISOString().slice(0, 10), today) !== "18+");
  const college = resolveCollege({
    role: user.role,
    seatedChamber: user.seats.some((seat) => seat.college === "CHAMBER"),
    seatedRanked: user.seats.some((seat) => seat.college === "RANKED"),
    upper: false,
    enteredThisSeason,
    override: user.collegeOverride,
    hasAthlete: user.athlete != null,
    minor,
  });
  return college != null;
}
