import { LocaleHref } from "@/components/LocaleSwitch";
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
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 pt-8 pb-16 text-sm text-ink/70 md:pb-8">
        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <LocaleHref key={link.href} href={link.href} className="hover:text-ocean">
              {t[FOOTER_KEY[link.href]]}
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
