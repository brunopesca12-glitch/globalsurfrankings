import { isoWeekBounds } from "@/lib/iso-week";
import type { Locale } from "@/lib/locale-path";

const WEEKDAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const WEEKDAY_PT = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"] as const;

/**
 * There is no separate submission deadline. An entry takes the UTC ISO week of `now`
 * (`isoWeek` / `isoWeekBounds`). That week ends at the next Monday 00:00 UTC, which is
 * Sunday 21:00 in Brasília (`America/Sao_Paulo`, UTC−3, no daylight saving).
 * The sentence states that boundary in Brasília time first, then UTC. It does not
 * include the ISO-week label.
 */
export function weekCloseSentence(now: Date, locale: Locale): string {
  const end = isoWeekBounds(now).end;
  const brasilia = new Date(end.getTime() - 3 * 60 * 60 * 1000);
  const localDay = locale === "pt" ? WEEKDAY_PT[brasilia.getUTCDay()] : WEEKDAY_EN[brasilia.getUTCDay()];
  const utcDay = locale === "pt" ? WEEKDAY_PT[end.getUTCDay()] : WEEKDAY_EN[end.getUTCDay()];
  const localClock = clock(brasilia.getUTCHours(), brasilia.getUTCMinutes());
  const utcClock = clock(end.getUTCHours(), end.getUTCMinutes());
  if (locale === "pt") {
    return `As inscrições desta semana fecham ${localDay} às ${localClock}, horário de Brasília, UTC−3 (${utcDay} ${utcClock} UTC).`;
  }
  return `Entries for this week close ${localDay} at ${localClock}, horário de Brasília, UTC−3 (${utcDay} ${utcClock} UTC).`;
}

function clock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
