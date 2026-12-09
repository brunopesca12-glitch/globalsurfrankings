import { LocaleHref } from "@/components/LocaleSwitch";
import { HIGHLIGHTER } from "@/lib/highlighter";
import { copy, seasonRangeLabel } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { FOOTER_LINKS, operatorName } from "@/lib/public-site";
import { SEASON_ONE } from "@/lib/seasons";

const FOOTER_KEY = {
  "/videos": "videos",
  "/calendar": "calendar",
  "/hashboards": "hashboards",
  "/sponsors": "sponsors",
  "/surfers": "surfers",
  "/judges": "judges",
  "/faq": "faq",
  "/about": "about",
  "/rules": "rules",
  "/terms": "terms",
  "/privacy": "privacy",
} as const;

export async function Footer() {
  const locale = await getLocale();
  const t = copy(locale);
  const seasonRange = seasonRangeLabel(locale);
  const operator = operatorName();
  return (
    <footer className="mt-16 border-t border-[#d9dde0]">
      <div className="mx-auto max-w-[1320px] px-5 pt-8 pb-24 text-sm text-[#59636a] md:pb-8">
        <nav aria-label={locale === "pt" ? "Rodapé" : "Footer"} className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <LocaleHref key={link.href} href={link.href} className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-[#3f6b00]">
              {link.href === "/sponsors" ? (
                // Bruno 09/12 10:07: Sponsors carries a yellow highlighter; the other items stay as they are.
                <span data-testid="footer-sponsors-highlight" className={`${HIGHLIGHTER} px-0.5 text-[#0b0d0e]`}>
                  {t[FOOTER_KEY[link.href]]}
                </span>
              ) : (
                t[FOOTER_KEY[link.href]]
              )}
            </LocaleHref>
          ))}
        </nav>
        <p className="mt-4">
          GSR · Global Surf Rankings · {SEASON_ONE.name} · {seasonRange}
        </p>
        <p className="mt-2">{t.boards}</p>
        <p className="mt-2">{t.unaffiliated}</p>
        <p className="mt-2">gsr.surf</p>
        {operator ? <p className="mt-3">{operator}</p> : null}
      </div>
    </footer>
  );
}
