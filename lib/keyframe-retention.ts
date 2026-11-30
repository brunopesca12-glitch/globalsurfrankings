import { ageBand, completedYears } from "@/lib/age";
import { MINOR_ORIGINAL_RETENTION_DAYS, originalRetentionDays, retainUntil } from "@/lib/retention";

export type KeyframeClock = {
  id: string;
  createdAt: Date | null;
  retainUntil: Date | null;
  entryCreatedAt: Date;
  birthIso: string | null;
  signedUpMinor: boolean;
};

/** A minor account, or a person under 18 on the stored day, keeps frames for 30 days. An adult keeps them for 90. */
export function keyframeIsMinor(input: { birthIso: string | null; signedUpMinor: boolean; onIso: string }): boolean {
  if (input.signedUpMinor) return true;
  if (!input.birthIso) return true;
  const band = ageBand(input.birthIso, input.onIso);
  const years = completedYears(input.birthIso, input.onIso);
  if (band == null || years == null) return true;
  if (band === "under-13" || band === "13-15" || band === "16-17") return true;
  return years < 18;
}

export function keyframeDays(minor: boolean, env: NodeJS.ProcessEnv = process.env): number {
  return minor ? MINOR_ORIGINAL_RETENTION_DAYS : originalRetentionDays(env);
}

export function keyframeDeadline(storedAt: Date, minor: boolean, env: NodeJS.ProcessEnv = process.env): Date {
  return retainUntil(storedAt, keyframeDays(minor, env));
}

function saoPauloDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Old rows have no retainUntil. The cron is the only place that fills that clock, from createdAt. */
export function resolveKeyframeClock(row: KeyframeClock): { retainUntil: Date; stamp: boolean } {
  if (row.retainUntil) return { retainUntil: row.retainUntil, stamp: false };
  const storedAt = row.createdAt ?? row.entryCreatedAt;
  const minor = keyframeIsMinor({
    birthIso: row.birthIso,
    signedUpMinor: row.signedUpMinor,
    onIso: saoPauloDay(storedAt),
  });
  return { retainUntil: keyframeDeadline(storedAt, minor), stamp: true };
}

export function keyframeDue(retainUntil: Date, now: Date): boolean {
  return retainUntil.getTime() <= now.getTime();
}
