import { LocaleHref } from "@/components/LocaleSwitch";
import { HIGHLIGHTER } from "@/lib/highlighter";
import { copy, seasonRangeLabel } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { readFoundingPresenter } from "@/lib/founding-presenter";
import { FOOTER_LINKS, operatorName } from "@/lib/public-site";
import { SEASON_ONE } from "@/lib/seasons";

export async function Footer() {
  const locale = await getLocale();
  const t = copy(locale);
  const seasonRange = seasonRangeLabel(locale);
  const operator = operatorName();
  const presenter = readFoundingPresenter();
  const label = (href: (typeof FOOTER_LINKS)[number]["href"]): string => {
    if (href === "/constitution") return locale === "pt" ? "Constituição" : "Constitution";
    if (href === "/how-it-works") return locale === "pt" ? "Como funciona" : "How it works";
    if (href === "/rules") return t.rules;
    if (href === "/audit") return t.publicLog;
    if (href === "/sponsors") return t.sponsors;
    if (href === "/faq") return t.faq;
    return t.about;
  };
  return (
    <footer className="mt-16 border-t border-[#d9dde0]">
      <div className="mx-auto max-w-[1440px] px-5 pt-8 pb-24 text-sm text-[#59636a] md:px-20 md:pb-8">
        <nav aria-label={locale === "pt" ? "Rodapé" : "Footer"} className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <LocaleHref key={link.href} href={link.href} className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-[#3f6b00]">
              {link.href === "/sponsors" ? (
                <span data-testid="footer-sponsors-highlight" className={`${HIGHLIGHTER} px-0.5 text-[#0b0d0e]`}>
                  {label(link.href)}
                </span>
              ) : (
                label(link.href)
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
        {presenter ? (
          <p className="mt-2 text-[#0b0d0e]" data-testid="footer-presenter">
            {locale === "pt"
              ? `Global Surf Rankings apresentado por ${presenter.name}`
              : `Global Surf Rankings presented by ${presenter.name}`}
          </p>
        ) : null}
        {operator ? <p className="mt-3">{operator}</p> : null}
      </div>
    </footer>
  );
}
