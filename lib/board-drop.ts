/** Monday noon America/Sao_Paulo. Vercel cron is a fixed UTC value (`0 15 * * 1`). Brazil has had no DST since 2019 (Decreto 9.772/2019). If DST returns (UTC−2), change the cron to `0 14 * * 1` so the drop stays at noon São Paulo; do not change the UTC week boundary. */
export const BOARD_DROP_ZONE = "America/Sao_Paulo";
export const BOARD_DROP_HOUR = 12;
export const BOARD_DROP_CRON = "0 15 * * 1";
export const BOARD_DROP_LABEL = "12:00 (Brasília time)";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function saoPauloClock(now: Date): { weekday: number; hour: number } {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: BOARD_DROP_ZONE,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((part) => [part.type, part.value]));
  const weekday = WEEKDAYS.indexOf(parts.weekday.slice(0, 3));
  return { weekday, hour: Number(parts.hour) };
}

export function isSaoPauloMonday(now: Date): boolean {
  return saoPauloClock(now).weekday === 1;
}

/** True once Monday noon has arrived in Brasília. Earlier the same morning the drop has not run. */
export function isBoardDropOpen(now: Date): boolean {
  const clock = saoPauloClock(now);
  return clock.weekday === 1 && clock.hour >= BOARD_DROP_HOUR;
}

export function cronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  const key = secret?.trim() ?? "";
  if (!key) return false;
  const header = authorization?.trim() ?? "";
  return header === `Bearer ${key}`;
}

/** Public sentence for the next board drop. After Monday noon it is past tense. */
export function mondayCountdown(now: Date): string {
  const clock = saoPauloClock(now);
  const at = `at ${BOARD_DROP_LABEL}`;
  if (clock.weekday === 1 && clock.hour < BOARD_DROP_HOUR) {
    return `Monday's verdict publishes today ${at}.`;
  }
  if (clock.weekday === 1) {
    return `Monday's verdict published today ${at}.`;
  }
  const days = (8 - clock.weekday) % 7;
  if (days === 1) return `Monday's verdict publishes tomorrow ${at}.`;
  return `Monday's verdict publishes in ${days} days, ${at}.`;
}
