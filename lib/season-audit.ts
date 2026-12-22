import { seasonOn, utcCalendarDay } from "@/lib/seasons";

/**
 * The original stays private until the season audit closes.
 * Season One closes on 31 October 2027 and the final ranking publishes on 1 November.
 * The audit is treated as closed on the day after the season ends.
 */
export function seasonAuditClosesOn(dayIso: string): string {
  const season = seasonOn(dayIso);
  const end = season?.endsOn ?? "2027-10-31";
  const close = new Date(`${end}T00:00:00.000Z`);
  close.setUTCDate(close.getUTCDate() + 1);
  return close.toISOString().slice(0, 10);
}

export function originalRetainUntil(now = new Date()): Date {
  const day = utcCalendarDay(now);
  const closes = seasonAuditClosesOn(day);
  return new Date(`${closes}T00:00:00.000Z`);
}

/** Audit close for the season that ends on `endsOn`: the day after the season ends. */
export function auditCloseAfterSeasonEnd(endsOn: Date | string): Date {
  const day = typeof endsOn === "string" ? endsOn.slice(0, 10) : endsOn.toISOString().slice(0, 10);
  const close = new Date(`${day}T00:00:00.000Z`);
  close.setUTCDate(close.getUTCDate() + 1);
  return close;
}
