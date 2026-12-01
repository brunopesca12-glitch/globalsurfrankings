import type { Edition } from "@/lib/constitution";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

/**
 * Portuguese cards use the words already on /pt: "Open", "Masters 40+",
 * "Masculino", "Feminino". The site does not call Open "Aberto".
 */
export function editionDivision(edition: Edition, locale: Locale): string {
  if (locale === "en") return edition.label;
  const t = copy("pt");
  const band = edition.category === "MASTERS_40" ? "Masters 40+" : "Open";
  const sex = edition.sex === "W" ? t.women : t.men;
  return `${band} — ${sex}`;
}

/** Guests go to the existing Create account route. Sign-up does not read callbackUrl. */
export function waveSubmitHref(locale: Locale, signedIn: boolean): string {
  if (signedIn) return locale === "pt" ? "/pt/enter" : "/enter";
  return locale === "pt" ? "/pt/sign-up" : "/sign-up";
}
