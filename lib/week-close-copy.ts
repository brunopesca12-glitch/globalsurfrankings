import type { Locale } from "@/lib/locale-path";

/**
 * Visible close on /enter. A wave submitted after Friday 23:59:59.999 UTC
 * belongs to the following competition week (`submissionWeek`).
 */
export const WEEK_CLOSE_EN =
  "Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week.";
export const WEEK_CLOSE_PT =
  "As inscrições fecham na sexta às 23:59 UTC. Uma onda enviada depois disso entra na semana seguinte.";

export function weekCloseSentence(locale: Locale): string {
  return locale === "pt" ? WEEK_CLOSE_PT : WEEK_CLOSE_EN;
}

/**
 * The three weekly clocks, shown on /enter, /ranking and in the top menu.
 *   submissions  Friday 23:59:59.999 UTC
 *   judging      Sunday 23:59:59.999 UTC
 *   ranking      Monday 12:00 UTC
 */
export const WEEK_SCHEDULE_EN =
  "Submissions close Friday at 23:59 UTC. Judging closes Sunday at 23:59 UTC. The ranking comes out Monday at 12:00 UTC.";
export const WEEK_SCHEDULE_PT =
  "As inscrições fecham na sexta às 23:59 UTC. O julgamento fecha no domingo às 23:59 UTC. O ranking sai na segunda às 12:00 UTC.";
/** One line for the top menu on desktop; on a 390 px phone it may wrap to two lines, never cut. */
export const WEEK_SCHEDULE_SHORT_EN = "Submit by Fri 23:59 · Judge by Sun 23:59 · Ranking Mon 12:00 UTC";
export const WEEK_SCHEDULE_SHORT_PT = "Envio até sex 23:59 · Julgamento até dom 23:59 · Ranking seg 12:00 UTC";

/** /enter already says the Friday close (WEEK_CLOSE_*); it adds the other two clocks. */
export const WEEK_JUDGE_RANK_EN = "Judging closes Sunday at 23:59 UTC. The ranking comes out Monday at 12:00 UTC.";
export const WEEK_JUDGE_RANK_PT = "O julgamento fecha no domingo às 23:59 UTC. O ranking sai na segunda às 12:00 UTC.";

export function weekJudgeRank(locale: Locale): string {
  return locale === "pt" ? WEEK_JUDGE_RANK_PT : WEEK_JUDGE_RANK_EN;
}

export function weekSchedule(locale: Locale): string {
  return locale === "pt" ? WEEK_SCHEDULE_PT : WEEK_SCHEDULE_EN;
}

export function weekScheduleShort(locale: Locale): string {
  return locale === "pt" ? WEEK_SCHEDULE_SHORT_PT : WEEK_SCHEDULE_SHORT_EN;
}
