import type { Locale } from "@/lib/locale-path";

/**
 * Visible close on /enter. There is no separate submission deadline: an entry
 * takes the UTC ISO week of now (`isoWeek` / `isoWeekBounds`), which ends at
 * the next Monday 00:00 UTC. Sunday 20:59 Brasília time is the last minute
 * still inside that week, the same clock /judges, /terms, and /faq already use.
 * UTC and the ISO-week label stay inside the details block.
 */
export const WEEK_CLOSE_EN = "Entries for this week close Sunday at 20:59, Brasília time.";
export const WEEK_CLOSE_PT = "As inscrições desta semana vão até domingo às 20:59, horário de Brasília.";

export function weekCloseSentence(locale: Locale): string {
  return locale === "pt" ? WEEK_CLOSE_PT : WEEK_CLOSE_EN;
}
