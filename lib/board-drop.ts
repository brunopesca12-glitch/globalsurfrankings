/** Monday 12:00 UTC. Vercel cron is the same UTC value (`0 12 * * 1`). */
export const BOARD_DROP_ZONE = "UTC";
export const BOARD_DROP_HOUR = 12;
export const BOARD_DROP_CRON = "0 12 * * 1";
export const BOARD_DROP_LABEL = "12:00 UTC";

export function utcClock(now: Date): { weekday: number; hour: number } {
  return { weekday: now.getUTCDay(), hour: now.getUTCHours() };
}

/** Kept for callers that still ask whether the drop day is Monday. */
export function saoPauloClock(now: Date): { weekday: number; hour: number } {
  return utcClock(now);
}

export function isUtcMonday(now: Date): boolean {
  return utcClock(now).weekday === 1;
}

export function isSaoPauloMonday(now: Date): boolean {
  return isUtcMonday(now);
}

/** True once Monday 12:00 UTC has arrived. Earlier the same morning the drop has not run. */
export function isBoardDropOpen(now: Date): boolean {
  const clock = utcClock(now);
  return clock.weekday === 1 && clock.hour >= BOARD_DROP_HOUR;
}

export { cronAuthorized } from "@/lib/cron-auth";

/** Public sentence for the next board drop. After Monday noon it is past tense. */
export function mondayCountdown(now: Date, locale: "en" | "pt" = "en"): string {
  const clock = utcClock(now);
  const days = (8 - clock.weekday) % 7;
  if (locale === "pt") {
    const at = "às 12:00 UTC";
    if (clock.weekday === 1 && clock.hour < BOARD_DROP_HOUR) return `O veredito de segunda é publicado hoje ${at}.`;
    if (clock.weekday === 1) return `O veredito de segunda foi publicado hoje ${at}.`;
    if (days === 1) return `O veredito de segunda é publicado amanhã ${at}.`;
    return `O veredito de segunda é publicado em ${days} dias, ${at}.`;
  }
  const at = `at ${BOARD_DROP_LABEL}`;
  if (clock.weekday === 1 && clock.hour < BOARD_DROP_HOUR) {
    return `Monday's verdict publishes today ${at}.`;
  }
  if (clock.weekday === 1) {
    return `Monday's verdict published today ${at}.`;
  }
  if (days === 1) return `Monday's verdict publishes tomorrow ${at}.`;
  return `Monday's verdict publishes in ${days} days, ${at}.`;
}
