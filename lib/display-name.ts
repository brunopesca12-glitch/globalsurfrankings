import { saoPauloToday } from "@/lib/age";
import { longDatePt } from "@/lib/i18n";
import { longDate } from "@/lib/seasons";

/** One display-name change every 30 days. Handle and /athlete/[handle] stay fixed. */
export const DISPLAY_NAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 80;

export function displayNameUnlockAt(changedAt: Date): Date {
  return new Date(changedAt.getTime() + DISPLAY_NAME_COOLDOWN_MS);
}

/** Null changedAt means the athlete has never used a change, so they may change once immediately. */
export function displayNameChangeAllowed(changedAt: Date | null | undefined, now: Date): boolean {
  if (!changedAt) return true;
  return now.getTime() >= displayNameUnlockAt(changedAt).getTime();
}

export function formatDisplayNameUnlockDate(unlockAt: Date, locale: "en" | "pt"): string {
  const iso = saoPauloToday(unlockAt);
  return locale === "pt" ? longDatePt(iso) : longDate(iso);
}

export function displayNameCooldownMessage(unlockAt: Date, locale: "en" | "pt"): string {
  const date = formatDisplayNameUnlockDate(unlockAt, locale);
  return locale === "pt"
    ? `Você pode mudar o nome de exibição uma vez a cada 30 dias. Você poderá mudá-lo de novo em ${date}.`
    : `You can change your display name once every 30 days. You can change it again on ${date}.`;
}

export function displayNameLockedNotice(unlockAt: Date, locale: "en" | "pt"): string {
  const date = formatDisplayNameUnlockDate(unlockAt, locale);
  return locale === "pt"
    ? `Você poderá mudar o nome de exibição de novo em ${date}.`
    : `You can change your display name again on ${date}.`;
}
