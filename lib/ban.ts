import { UTC_MINUS_3_MS } from "@/lib/iso-week";

/** Constitution Art. 8 and Art. 38: the athlete is banned from the platform for one year. */
export const BAN_DURATION_YEARS = 1;

export type BanFields = {
  bannedAt: Date | null;
  bannedUntil?: Date | null;
};

/** UTC calendar years. 29 Feb becomes 1 Mar in a non-leap destination year (JS Date rule). */
export function addCalendarYears(from: Date, years: number): Date {
  const until = new Date(from.getTime());
  until.setUTCFullYear(until.getUTCFullYear() + years);
  return until;
}

/**
 * End of the ban. A stored bannedUntil wins.
 * Rows with bannedAt set and bannedUntil null (legacy, before the column existed)
 * are treated as expiring at bannedAt + 1 year, without writing that date.
 */
export function banExpiresAt(user: BanFields): Date | null {
  if (!user.bannedAt) return null;
  return user.bannedUntil ?? addCalendarYears(user.bannedAt, BAN_DURATION_YEARS);
}

/** Active only before bannedUntil (or the inferred end). Equal to the end instant is not active. */
export function isBanActive(user: BanFields, now = new Date()): boolean {
  const until = banExpiresAt(user);
  return until != null && now.getTime() < until.getTime();
}

/** The judging screens send an account to /judge while it is banned (not yet expired) or suspended. */
export function judgingOnHold(
  user: BanFields & { suspendedAt: Date | null },
  now = new Date(),
): boolean {
  return isBanActive(user, now) || user.suspendedAt != null;
}

export function banWriteData(now: Date, reason: string) {
  return {
    bannedAt: now,
    bannedUntil: addCalendarYears(now, BAN_DURATION_YEARS),
    banReason: reason,
    suspendedAt: null,
  };
}

const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const PT_MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** Wall time in UTC−03. The label is always «UTC−03», never «horário de Brasília». */
export function formatBanEnd(until: Date, locale: "en" | "pt"): string {
  const wall = new Date(until.getTime() - UTC_MINUS_3_MS);
  const day = wall.getUTCDate();
  const month = wall.getUTCMonth();
  const year = wall.getUTCFullYear();
  const hh = String(wall.getUTCHours()).padStart(2, "0");
  const mm = String(wall.getUTCMinutes()).padStart(2, "0");
  if (locale === "pt") {
    return `${day} de ${PT_MONTHS[month]} de ${year}, ${hh}:${mm} (UTC−03)`;
  }
  return `${day} ${EN_MONTHS[month]} ${year}, ${hh}:${mm} UTC−03`;
}

export function banMessage(locale: "en" | "pt", until: Date): string {
  const when = formatBanEnd(until, locale);
  if (locale === "pt") return `Esta conta está banida até ${when}.`;
  return `This account is banned until ${when}.`;
}

export function activeBanMessage(user: BanFields, locale: "en" | "pt", now = new Date()): string | null {
  if (!isBanActive(user, now)) return null;
  const until = banExpiresAt(user);
  if (!until) return null;
  return banMessage(locale, until);
}
