import Link from "next/link";
import { LocaleHref } from "@/components/LocaleSwitch";
import { ModalityTabs } from "@/components/TopFive";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import type { RankingRow } from "@/lib/data";
import { editionDivision, waveSubmitHref } from "@/lib/edition-label";
import { WHAT_IS_GSR, WHAT_IS_GSR_PT } from "@/lib/home-copy";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { seasonStatus } from "@/lib/season-status";
import { fiveRows, type FiveRow } from "@/lib/top-five";

function namedRows(rows: FiveRow[]): FiveRow[] {
  return rows.filter((row) => row.name);
}

function UploadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 16V5" strokeLinecap="round" />
      <path d="M7 9l5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" strokeLinecap="round" />
    </svg>
  );
}

function StepIcon({ kind }: { kind: "wave" | "judge" | "rank" }) {
  if (kind === "wave") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 16c2-4 4-4 6 0s4 4 6 0 4-4 4 0" strokeLinecap="round" />
        <path d="M12 8V3" strokeLinecap="round" />
        <path d="M9 5l3-3 3 3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "judge") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M8 20h8" strokeLinecap="round" />
        <path d="M12 20V10" strokeLinecap="round" />
        <path d="M12 10l6-3-2 7H8L6 7l6 3z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 18h16" strokeLinecap="round" />
      <path d="M7 18V11h3v7M14 18V7h3v11" strokeLinejoin="round" />
    </svg>
  );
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
  const aboutHref = locale === "pt" ? "/pt/about" : "/about";
  const promise = locale === "pt" ? WHAT_IS_GSR_PT : WHAT_IS_GSR.title;
  const boards = THEMES.flatMap((theme) => {
    const rows = namedRows(fiveRows(editions.get(`${theme.slug}:${featured.category}:${featured.sex}`)?.values()));
    if (rows.length === 0) return [];
    return [{ slug: theme.slug, name: locale === "pt" ? theme.namePt : theme.name, rows }];
  });
  const hasReal = boards.length > 0;
  const call = status.open
    ? t.seasonOpen
    : locale === "pt"
      ? `A Season One abre em ${status.date}. ${t.beFirst}`
      : `Season One opens ${status.date}. ${t.beFirst}`;
  const steps = [
    { kind: "wave" as const, label: t.stepSubmit },
    { kind: "judge" as const, label: t.stepJudgeThree },
    { kind: "rank" as const, label: t.stepJoin },
  ];

  return (
    <>
      <section className="bg-paper pb-24 md:pb-8">
        <div className="mx-auto flex max-w-3xl flex-col px-5 pt-6 md:max-w-5xl md:px-10 md:pt-10">
          <h1 className="max-w-4xl font-serif text-4xl leading-tight text-ink md:text-5xl">{promise}</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/75">{t.homeSupport}</p>
          <div className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:items-center">
            <Link
              href={submitHref}
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#b8540e] px-8 text-lg text-white"
            >
              <UploadIcon />
              {signedIn ? t.submitWave : t.createFree}
            </Link>
            <LocaleHref
              href="/judge"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-ink/40 px-6 text-base text-ink"
            >
              {t.judge}
            </LocaleHref>
          </div>
          {hasReal ? (
            <div className="mt-8">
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
          ) : (
            <div className="mt-6 rounded-2xl bg-[#0d3a48] px-5 py-5 text-[#f4efe6] md:px-8 md:py-6">
              <p className="font-serif text-3xl leading-tight md:text-4xl">{call}</p>
              <ol className="mt-4 grid gap-3 sm:grid-cols-3">
                {steps.map((step) => (
                  <li key={step.label} className="flex items-center gap-3 text-lg">
                    <span className="text-[#e6d3b0]">
                      <StepIcon kind={step.kind} />
                    </span>
                    {step.label}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <Link
            href={aboutHref}
            className="mt-6 inline-flex min-h-11 w-fit items-center justify-center self-start rounded-full border border-ink/40 px-6 text-base text-ink"
          >
            {t.howItWorks}
          </Link>
        </div>
      </section>
    </>
  );
}
