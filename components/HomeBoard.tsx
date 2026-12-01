import Link from "next/link";
import { HeroBackdrop, HeroWave } from "@/components/HeroBackdrop";
import { ModalityTabs } from "@/components/TopFive";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import type { RankingRow } from "@/lib/data";
import { editionDivision, waveSubmitHref } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { seasonStatus } from "@/lib/season-status";
import { fiveRows } from "@/lib/top-five";

export function HomeBoard({
  locale,
  signedIn,
  editions,
}: {
  locale: Locale;
  signedIn: boolean;
  editions: Map<string, Map<string, RankingRow>>;
}) {
  const t = copy(locale);
  const status = seasonStatus(new Date(), locale);
  const featured = EDITIONS[0]!;
  const submitHref = waveSubmitHref(locale, signedIn);
  const aboutHref = locale === "pt" ? "/pt/about" : "/about";
  const boards = THEMES.map((theme) => ({
    slug: theme.slug,
    name: locale === "pt" ? theme.namePt : theme.name,
    rows: fiveRows(editions.get(`${theme.slug}:${featured.category}:${featured.sex}`)?.values()),
  }));
  const seasonLine = status.open
    ? t.seasonOpen
    : locale === "pt"
      ? `A Season One abre em ${status.date} · Dezembro é um teste fechado`
      : `Season One opens ${status.date} · December is a closed test`;

  return (
    <>
      <section className="md:grid md:min-h-[calc(100vh-4.5rem)] md:grid-cols-2">
        <div className="relative flex flex-col overflow-hidden bg-[#0d3a48] text-[#f4efe6] md:min-h-full">
          <HeroBackdrop />
          <div className="relative z-10 px-5 pb-6 pt-8 md:flex md:flex-1 md:flex-col md:justify-center md:px-10 md:py-14">
            <h1 className="max-w-xl font-serif text-4xl leading-tight md:text-6xl">{t.homeHook}</h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#f4efe6]/90">{t.homeSupport}</p>
            <p className="mt-3 max-w-md text-xs leading-5 tracking-wide text-[#e6d3b0]">{seasonLine}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={submitHref} className="inline-flex min-h-12 items-center bg-[#f4efe6] px-5 text-[#07161c]">
                {t.submitWave}
              </Link>
              {/* /pt/judge does not exist. The English judge route stays. */}
              <Link href="/judge" className="inline-flex min-h-12 items-center border border-[#f4efe6] bg-[#07161c] px-5 text-[#f4efe6]">
                {t.judge}
              </Link>
            </div>
          </div>
          <div className="relative z-0 h-24 shrink-0 md:h-40">
            <HeroWave />
          </div>
        </div>
        <div className="bg-paper px-5 py-4 md:px-8 md:py-10">
          <ModalityTabs
            boards={boards}
            division={editionDivision(featured, locale)}
            slotOpen={t.slotOpen}
            beFirst={t.beFirst}
            submitHref={submitHref}
          />
          <p className="mt-3 text-sm">
            <Link href={locale === "pt" ? "/pt/ranking" : "/ranking"} className="text-ocean">
              {t.allDivisions}
            </Link>
          </p>
        </div>
      </section>
      <p className="mx-auto max-w-5xl px-5 py-8 text-sm">
        <Link href={aboutHref} className="text-ocean">
          {t.howItWorks}
        </Link>
      </p>
    </>
  );
}
