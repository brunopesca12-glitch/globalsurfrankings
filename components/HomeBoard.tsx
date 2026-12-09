import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { HomeRanking } from "@/components/HomeRanking";
import { HERO_STILL, IllustrativeTag } from "@/components/light-ui";
import { LocaleHref } from "@/components/LocaleSwitch";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import type { RankingRow } from "@/lib/data";
import { shownEdition, waveSubmitHref } from "@/lib/edition-label";
import { WHAT_IS_GSR_PT } from "@/lib/home-copy";
import { copy, longDatePt } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { editionLine } from "@/lib/panel";
import { SEASON_ONE } from "@/lib/seasons";
import { seasonStatus } from "@/lib/season-status";
import { fiveRows } from "@/lib/top-five";
import { WORLD_BOARD, worldRanking } from "@/lib/ranking-columns";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function opensOn(locale: Locale, beFirst: string): string {
  if (locale === "pt") return `A Season One abre em ${longDatePt(SEASON_ONE.startsOn)}. ${beFirst}`;
  const month = MONTHS[Number(SEASON_ONE.startsOn.slice(5, 7)) - 1];
  const day = Number(SEASON_ONE.startsOn.slice(8, 10));
  return `Season One opens on ${month} ${day}, ${SEASON_ONE.startsOn.slice(0, 4)}. ${beFirst}`;
}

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
  const division = shownEdition(editionLine(featured.category, featured.sex), locale);
  // Bruno 09/12 10:02: the default is the consolidated Season World Ranking; modalities are tabs.
  const boards = [
    {
      slug: WORLD_BOARD,
      name: locale === "pt" ? "Mundial" : "World",
      rows: fiveRows(worldRanking(editions, featured.category, featured.sex)),
    },
    ...THEMES.map((theme) => ({
      slug: theme.slug,
      name: locale === "pt" ? theme.namePt : theme.name,
      rows: fiveRows(editions.get(`${theme.slug}:${featured.category}:${featured.sex}`)?.values()),
    })),
  ];
  const steps = [
    { icon: "video" as const, step: "1", label: t.stepSubmit },
    { icon: "scale" as const, step: "2", label: t.stepJudgeThree },
    { icon: "trophy" as const, step: "3", label: locale === "en" ? "Enter the ranking" : t.stepJoin },
  ];
  const heading = status.open ? t.seasonOpen : opensOn(locale, t.beFirst);

  return (
    <>
      <section className="mx-auto grid max-w-[1320px] gap-6 px-4 md:grid-cols-3 md:px-10">
        <div className="min-w-0 md:col-span-2">
          <div className="relative flex min-h-[540px] flex-col overflow-hidden rounded-[14px] md:min-h-[600px]">
            <Image src={HERO_STILL} alt="" fill priority className="object-cover object-[62%_center] md:object-center" sizes="(min-width: 768px) 880px, 100vw" />
            <div
              className="absolute inset-0 md:hidden"
              style={{
                background:
                  "linear-gradient(0deg, rgba(6,8,9,.97) 0%, rgba(6,8,9,.95) 40%, rgba(6,8,9,.90) 62%, rgba(6,8,9,.82) 76%, rgba(6,8,9,.42) 88%, rgba(6,8,9,.14) 100%)",
              }}
            />
            <div
              className="absolute inset-0 hidden md:block"
              style={{
                background:
                  "linear-gradient(90deg, rgba(6,8,9,.96) 0px, rgba(6,8,9,.92) 280px, rgba(6,8,9,.86) 480px, rgba(6,8,9,.78) 560px, rgba(6,8,9,.22) 720px, rgba(6,8,9,.06) 100%)",
              }}
            />
            <IllustrativeTag locale={locale} className="right-4 top-4" />
            <div className="relative z-10 mt-auto max-w-[680px] p-6 text-white md:p-12">
              <h1 className="font-serif text-[42px] leading-[1.05] md:text-[64px] md:leading-[1.04]">
                {locale === "pt" ? (
                  WHAT_IS_GSR_PT
                ) : (
                  // Bruno 09/12 19:47 (lote item 8), approved v3. No Portuguese version yet: PT keeps WHAT_IS_GSR_PT.
                  <span data-testid="home-headline">
                    <span className="block">Wave by wave, </span>
                    <span className="block">week by week. </span>
                    <span className="block">The world of surfing, </span>
                    <span className="block">ranking itself.</span>
                  </span>
                )}
              </h1>
              <p className="mt-3 text-[16px] leading-snug text-white/90 md:mt-4 md:text-[18px]">{t.homeSupport}</p>
              <div className="mt-5 flex flex-col gap-3 md:mt-7 md:flex-row md:items-center">
                <Link
                  href={submitHref}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#c8ff3d] px-8 py-4 text-lg font-bold text-[#0b0d0e]"
                >
                  {signedIn ? t.submitWave : t.createFree}
                </Link>
                <LocaleHref
                  href="/judge"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/65 px-6 py-3.5 font-semibold text-white backdrop-blur"
                >
                  <Icon name="scale" className="h-5 w-5" />
                  {t.judge}
                </LocaleHref>
              </div>
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <HomeRanking
            locale={locale}
            boards={boards}
            division={division}
            seeHref={locale === "pt" ? "/pt/ranking" : "/ranking"}
            seeLabel={locale === "en" ? "See full ranking" : t.seeRankings}
            surferLabel={t.surferExample}
          />
        </div>
      </section>
      <section className="mx-auto max-w-[1320px] px-4 pt-4 md:px-10 md:pt-8">
        <div className="rounded-[14px] border border-[#d9dde0] bg-white px-6 py-6 text-[#0b0d0e] md:px-12 md:py-10">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_2.2fr] md:gap-12">
            <h2 className="font-serif text-[30px] leading-tight md:text-[40px] md:leading-[1.1]">
              {status.open ? (
                heading
              ) : (
                <>
                  {heading.replace(t.beFirst, "")}
                  <span className="text-[#3f6b00]">{t.beFirst}</span>
                </>
              )}
            </h2>
            <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
              {steps.map((step) => (
                <li key={step.step} className="flex items-center gap-4 rounded-[10px] border border-[#d9dde0] bg-[#fafafa] p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#c8ff3d] text-[#0b0d0e]">
                    <Icon name={step.icon} className="h-6 w-6" />
                  </span>
                  <span>
                    <span className="block text-[11px] uppercase tracking-[0.18em] text-[#59636a]">
                      {locale === "en" ? `Step ${step.step}` : step.step}
                    </span>
                    <span className="font-serif text-[22px] leading-tight">{step.label}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
      {/* Bruno 09/12 10:04: the "December is a closed test" line is gone. */}
    </>
  );
}
