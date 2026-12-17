import { seasonOn, utcCalendarDay, type SeasonSpan } from "@/lib/seasons";

/**
 * Annual judging bank (pure, no database).
 * Every CREDIT_BALLOTS sealed ballots of other athletes' waves in a season earn one submission credit.
 * Each wave sent in that season spends one. The balance is computed from data that already exists:
 * sealed ballots in the season, minus waves already sent in the season. No stored counter.
 * The one-wave-per-modality-per-week limit is separate and unchanged.
 */
export const CREDIT_BALLOTS = 3;

export type CreditBalance = {
  /** Distinct sealed ballots counted in the season. */
  sealed: number;
  /** floor(sealed / 3), all credits earned this season. */
  earned: number;
  /** Waves sent in the season (each spent one credit). */
  spent: number;
  /** Credits free to use now. Never negative. */
  available: number;
  /** Sealed ballots still owed so every wave already sent is covered. 0 when none. */
  owed: number;
  /** Ballots still needed for the next free credit (1 to 3), or the owed number while waves are uncovered. */
  toNext: number;
  /** Sealed ballots still needed before a wave sent now would be covered. 0 when a credit is free. */
  needForNewWave: number;
};

export function creditsEarned(sealed: number): number {
  const count = Number.isFinite(sealed) ? Math.max(0, Math.floor(sealed)) : 0;
  return Math.floor(count / CREDIT_BALLOTS);
}

export function creditBalance(input: { sealed: number; sent: number }): CreditBalance {
  const sealed = Number.isFinite(input.sealed) ? Math.max(0, Math.floor(input.sealed)) : 0;
  const spent = Number.isFinite(input.sent) ? Math.max(0, Math.floor(input.sent)) : 0;
  const earned = creditsEarned(sealed);
  const available = Math.max(0, earned - spent);
  const owed = Math.max(0, spent * CREDIT_BALLOTS - sealed);
  const toNext = CREDIT_BALLOTS - (sealed % CREDIT_BALLOTS);
  const needForNewWave = Math.max(0, CREDIT_BALLOTS * (spent + 1) - sealed);
  return { sealed, earned, spent, available, owed, toNext: owed > 0 ? owed : toNext, needForNewWave };
}

/** One line for the owner view (/profile, /my-waves). */
export function creditLine(balance: CreditBalance, locale: "en" | "pt"): string {
  const { available, sealed, owed, toNext } = balance;
  if (locale === "pt") {
    const credits = available === 1 ? "1 crédito de envio" : `${available} créditos de envio`;
    const tail =
      owed > 0
        ? `faltam ${owed} ${owed === 1 ? "julgamento selado" : "julgamentos selados"} para cobrir as ondas já enviadas`
        : `faltam ${toNext} ${toNext === 1 ? "julgamento" : "julgamentos"} para o próximo`;
    return `${credits}. A cada ${CREDIT_BALLOTS} julgamentos selados na temporada você ganha 1; ${sealed} nesta temporada, ${tail}.`;
  }
  const credits = available === 1 ? "1 submission credit" : `${available} submission credits`;
  const tail =
    owed > 0
      ? `${owed} more sealed ${owed === 1 ? "ballot" : "ballots"} to cover the waves you already sent`
      : `${toNext} more ${toNext === 1 ? "ballot" : "ballots"} to the next one`;
  return `${credits}. Every ${CREDIT_BALLOTS} ballots you seal in the season earns 1; ${sealed} this season, ${tail}.`;
}

/** First screen after a new account. The 3-for-1 rule is CREDIT_BALLOTS; this only explains it. */
export function signupWelcome(locale: "en" | "pt"): { body: string; submit: string; judge: string } {
  if (locale === "pt") {
    return {
      body: `Bem-vindo. Você pode enviar sua onda. A cada ${CREDIT_BALLOTS} julgamentos, 1 envio é liberado.`,
      submit: "Enviar onda",
      judge: "Julgar ondas",
    };
  }
  return {
    body: `Welcome. You can submit your wave. Every ${CREDIT_BALLOTS} judgments unlock 1 submission.`,
    submit: "Submit wave",
    judge: "Judge waves",
  };
}

/** The submission screen notice. Sending a wave spends one credit. */
export function creditSubmitNotice(balance: CreditBalance, locale: "en" | "pt"): string {
  const { available, needForNewWave } = balance;
  if (locale === "pt") {
    if (available > 0) {
      return `Você tem ${available} ${available === 1 ? "crédito de envio" : "créditos de envio"}. Enviar esta onda usa 1 e ela entra direto, sem esperar julgamentos desta semana.`;
    }
    return `Você não tem crédito de envio agora. Esta onda fica retida até você selar mais ${needForNewWave} julgamentos na temporada (a cada ${CREDIT_BALLOTS} você ganha 1 crédito).`;
  }
  if (available > 0) {
    return `You have ${available} submission ${available === 1 ? "credit" : "credits"}. Sending this wave uses 1 and it goes straight in, without waiting for this week's judging.`;
  }
  return `You have no submission credit right now. This wave is held until you have sealed ${needForNewWave} more ballots this season (every ${CREDIT_BALLOTS} earns 1 credit).`;
}

/**
 * The bank's window is the season that contains `at` (preseason or an official season),
 * from SeasonSpan.startsOn to endsOn on the UTC calendar day, the clock seasonOn uses.
 * It resets when a new season starts. `null` means `at` is before any season.
 */
export function bankSeason(at: Date): SeasonSpan | null {
  return seasonOn(utcCalendarDay(at));
}

/** Key shared by the seals, the waves sent and the balance of one season. */
export function bankSeasonKey(season: SeasonSpan | null): string | null {
  return season ? `${season.startsOn}..${season.endsOn}` : null;
}

/** The season a seal belongs to: by sealedAt, or by when the ballot was drawn when sealedAt is null. */
export function sealSeasonKey(sealedAt: Date | null): string | null {
  return sealedAt ? bankSeasonKey(bankSeason(sealedAt)) : null;
}
