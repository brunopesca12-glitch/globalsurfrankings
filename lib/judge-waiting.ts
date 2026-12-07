import { WEEKLY_JUDGING_BALLOTS } from "@/lib/constitution";
import type { Locale } from "@/lib/locale-path";

/**
 * "N of 8 waiting": N is the number of open ballots on the judge's desk this week
 * (JudgeSession.open), out of the weekly queue size. It does not read the duty
 * counter, so it does not inherit the "remaining stays 3" fault (issue #176).
 */
export function waitingLine(open: number, locale: Locale): string {
  const n = Math.max(0, Math.min(WEEKLY_JUDGING_BALLOTS, Math.trunc(open)));
  return locale === "pt"
    ? `${n} de ${WEEKLY_JUDGING_BALLOTS} aguardando`
    : `${n} of ${WEEKLY_JUDGING_BALLOTS} waiting`;
}
