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

/**
 * Bruno 09/12 13:13–15:58 (lote item 5): the three weekly clocks, shown on /enter,
 * /ranking and in the top menu. The code that applies them:
 *   submissions  lib/iso-week.ts:62 submissionWeek (Friday 23:59:59.999 UTC−03)
 *   judging      lib/iso-week.ts:103 sealWeekOpen / :91 judgingClose (Sunday 23:59:59.999 UTC−03)
 *   ranking      lib/board-drop.ts:26 isBoardDropOpen (Monday 12:00 America/Sao_Paulo)
 * UTC−03 is Brasília time (BRT). This file only words them; it does not change any clock.
 */
export const WEEK_SCHEDULE_EN =
  "Submissions close Friday at 23:59 UTC−03. Judging closes Sunday at 23:59 UTC−03. The ranking comes out Monday at 12:00 UTC−03.";
export const WEEK_SCHEDULE_PT =
  "As inscrições fecham na sexta às 23:59 (UTC−03). O julgamento fecha no domingo às 23:59 (UTC−03). O ranking sai na segunda às 12:00 (UTC−03).";
/** One line for the top menu on desktop; on a 390 px phone it may wrap to two lines, never cut. */
export const WEEK_SCHEDULE_SHORT_EN = "Submit by Fri 23:59 · Judge by Sun 23:59 · Ranking Mon 12:00 (UTC−03)";
export const WEEK_SCHEDULE_SHORT_PT = "Envio até sex 23:59 · Julgamento até dom 23:59 · Ranking seg 12:00 (UTC−03)";

/** /enter already says the Friday close (WEEK_CLOSE_*); it adds the other two clocks. */
export const WEEK_JUDGE_RANK_EN = "Judging closes Sunday at 23:59 UTC−03. The ranking comes out Monday at 12:00 UTC−03.";
export const WEEK_JUDGE_RANK_PT = "O julgamento fecha no domingo às 23:59 (UTC−03). O ranking sai na segunda às 12:00 (UTC−03).";

export function weekJudgeRank(locale: Locale): string {
  return locale === "pt" ? WEEK_JUDGE_RANK_PT : WEEK_JUDGE_RANK_EN;
}

export function weekSchedule(locale: Locale): string {
  return locale === "pt" ? WEEK_SCHEDULE_PT : WEEK_SCHEDULE_EN;
}

export function weekScheduleShort(locale: Locale): string {
  return locale === "pt" ? WEEK_SCHEDULE_SHORT_PT : WEEK_SCHEDULE_SHORT_EN;
}
