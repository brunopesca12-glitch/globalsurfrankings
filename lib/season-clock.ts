import { mondayCountdown as boardDropCountdown } from "@/lib/board-drop";
import { formatDate } from "@/lib/format";
import { longDatePt } from "@/lib/i18n";
import { judgingWeek, submissionWeek, weekKey } from "@/lib/iso-week";
import type { Locale } from "@/lib/locale-path";
import { PRESEASON, SEASON_ONE, seasonOn, seasonWindow, utcCalendarDay, type SeasonSpan } from "@/lib/seasons";

export type CircuitPhase = "preseason" | "live" | "closed";

export type CircuitClock = {
  phase: CircuitPhase;
  weekKey: string;
  headline: string;
  detail: string;
};

/** The public clock. Before opening day the calendar week is a demo week, not the circuit. */
export function circuitClock(now: Date, season?: SeasonSpan, locale: Locale = "en"): CircuitClock {
  const today = utcCalendarDay(now);
  const week = submissionWeek(now);
  const key = weekKey(week.isoYear, week.isoWeek);
  const window = seasonWindow(today);
  const pt = locale === "pt";
  if (window === "preseason") {
    return {
      phase: "preseason",
      weekKey: key,
      headline: pt ? "Teste fechado" : "Closed test",
      detail: pt
        ? `Os pontos do teste fechado não contam para ${SEASON_ONE.name}, que começa em ${longDatePt(SEASON_ONE.startsOn)}. Os resultados ainda saem na segunda às 12:00 UTC−03.`
        : `Points from the closed test do not count toward ${SEASON_ONE.name}, which starts ${formatDate(SEASON_ONE.startsOn)}. Results still publish Monday at 12:00 UTC−03.`,
    };
  }
  if (window === "before") {
    return {
      phase: "preseason",
      weekKey: key,
      headline: pt
        ? `${SEASON_ONE.name} começa em ${longDatePt(SEASON_ONE.startsOn)}`
        : `${SEASON_ONE.name} starts ${formatDate(SEASON_ONE.startsOn)}`,
      detail: pt
        ? `O teste fechado abre em ${longDatePt(PRESEASON.startsOn)}. Esta semana (${key}) é antes disso, e os pontos do teste fechado não contam para ${SEASON_ONE.name}. Os resultados ainda saem na segunda às 12:00 UTC−03.`
        : `The closed test opens ${formatDate(PRESEASON.startsOn)}. This week (${key}) is before that, and points from the closed test will not count toward ${SEASON_ONE.name}. Results still publish Monday at 12:00 UTC−03.`,
    };
  }
  const active = season ?? seasonOn(today);
  if (!active || today < active.startsOn || today > active.endsOn) {
    const name = active?.name ?? SEASON_ONE.name;
    return {
      phase: "closed",
      weekKey: key,
      headline: `${name} has closed`,
      detail: `The calendar week is ${key}.`,
    };
  }
  return {
    phase: "live",
    weekKey: key,
    headline: `This week ${key}`,
    detail: "Verdicts publish Monday at 12:00 UTC−03.",
  };
}

/** An entry week recorded before the season, or outside the live season, is labelled a demo week. */
export function entryWeekLabel(
  isoYear: number,
  isoWeekNumber: number,
  now: Date,
  season?: SeasonSpan,
  locale: "en" | "pt" = "en",
): string {
  const key = weekKey(isoYear, isoWeekNumber);
  const clock = circuitClock(now, season);
  if (clock.phase !== "live") return locale === "pt" ? `Semana ${key}` : `Week ${key}`;
  return key;
}

/** Days until the next Monday verdict. Zero when today is Monday. */
export function daysUntilMonday(now: Date): number {
  const day = now.getUTCDay();
  return day === 1 ? 0 : (8 - day) % 7;
}

/** Monday noon America/Sao_Paulo. Vercel cron is a fixed UTC value (`0 15 * * 1`). Brazil has had no DST since 2019 (Decreto 9.772/2019). If DST returns (UTC−2), change the cron to `0 14 * * 1` so the drop stays at noon São Paulo; do not change the UTC week boundary. */
export { isBoardDropOpen } from "@/lib/board-drop";

/** Verdict copy in America/Sao_Paulo. After Monday noon the sentence is past tense. */
export function mondayCountdown(now: Date, locale: "en" | "pt" = "en"): string {
  return boardDropCountdown(now, locale);
}

export type PurseMirror = {
  tone: "none" | "unpaid" | "pending";
  text: string;
};

export function purseMirror(input: {
  college: "LEGENDS" | "PROFESSIONALS" | "CHAMBER" | "RANKED" | "PUBLIC" | null;
  today: string;
  startsOn: string;
}): PurseMirror {
  if (input.today < input.startsOn || !input.college) {
    return {
      tone: "none",
      text: "Season One. Rankings are season points.",
    };
  }
  if (input.college === "LEGENDS" || input.college === "PROFESSIONALS") {
    return {
      tone: "pending",
      text: "Rankings are season points.",
    };
  }
  return {
    tone: "unpaid",
      text: "Your record is how close you sat to Monday.",
  };
}

/** Consecutive weeks with a sealed ballot, allowing the current week to still be open. */
export function judgingStreak(
  sealedWeeks: readonly { isoYear: number; isoWeek: number }[],
  now: Date,
): number {
  const have = new Set(sealedWeeks.map((week) => weekKey(week.isoYear, week.isoWeek)));
  let cursor = new Date(now.getTime());
  const current = judgingWeek(cursor);
  if (!have.has(weekKey(current.isoYear, current.isoWeek))) {
    cursor = new Date(cursor.getTime() - 7 * 86_400_000);
  }
  let streak = 0;
  for (let i = 0; i < 60; i += 1) {
    const week = judgingWeek(cursor);
    if (!have.has(weekKey(week.isoYear, week.isoWeek))) break;
    streak += 1;
    cursor = new Date(cursor.getTime() - 7 * 86_400_000);
  }
  return streak;
}
