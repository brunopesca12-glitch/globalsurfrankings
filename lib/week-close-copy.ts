import type { Locale } from "@/lib/locale-path";

/**
 * Visible close on /enter. A wave submitted after Friday 23:59:59.999 UTC−03
 * belongs to the following competition week (`submissionWeek`).
 */
export const WEEK_CLOSE_EN =
  "Submissions close on Friday at 23:59 UTC−03. A wave submitted after that enters the following week.";
export const WEEK_CLOSE_PT =
  "As inscrições fecham na sexta às 23:59 (UTC−03). Uma onda enviada depois disso entra na semana seguinte.";

export function weekCloseSentence(locale: Locale): string {
  return locale === "pt" ? WEEK_CLOSE_PT : WEEK_CLOSE_EN;
}
