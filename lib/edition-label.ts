import { THEMES } from "@/lib/catalogue";
import type { Edition } from "@/lib/constitution";
import { CATEGORY_LABEL, CATEGORY_LABEL_PT } from "@/lib/category";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";

/**
 * Portuguese cards use the words already on /pt: "Open", "Masters 40+",
 * "Masculino", "Feminino". The site does not call Open "Aberto".
 */
export function editionDivision(edition: Edition, locale: Locale): string {
  if (locale === "en") return edition.label;
  const t = copy("pt");
  const band = CATEGORY_LABEL_PT[edition.category] ?? "Open";
  const sex = edition.sex === "W" ? t.women : t.men;
  return `${band} — ${sex}`;
}

/** English event titles are catalogue names. Portuguese uses namePt. */
export function shownEvent(name: string, locale: Locale): string {
  if (locale !== "pt") return name;
  return THEMES.find((theme) => theme.name === name)?.namePt ?? name;
}

/** editionLine() writes "Men's Open" and "Women's Masters 40+". */
export function shownEdition(line: string, locale: Locale): string {
  if (locale !== "pt") return line;
  // editionLine() writes "Men's <division>" / "Women's <division>" for every Season One division (items 9, 9b, 9c).
  const match = /^(Men|Women)'s (.+)$/.exec(line);
  if (!match) return line;
  const code = Object.keys(CATEGORY_LABEL).find((key) => CATEGORY_LABEL[key] === match[2]);
  if (!code) return line;
  return `${CATEGORY_LABEL_PT[code]} ${match[1] === "Women" ? "feminino" : "masculino"}`;
}

/** Guests go to the existing Create account route. Sign-up does not read callbackUrl. */
export function waveSubmitHref(locale: Locale, signedIn: boolean): string {
  if (signedIn) return locale === "pt" ? "/pt/enter" : "/enter";
  return locale === "pt" ? "/pt/sign-up" : "/sign-up";
}
