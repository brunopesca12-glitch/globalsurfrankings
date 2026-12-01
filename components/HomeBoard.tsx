import Link from "next/link";
import { ModalityTabs } from "@/components/TopFive";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import type { RankingRow } from "@/lib/data";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { copy } from "@/lib/i18n";
import type { Locale } from "@/lib/locale-path";
import { seasonStatus } from "@/lib/season-status";
import { fiveRows } from "@/lib/top-five";

const PT_TITLE = "A GSR é o ranking mundial semanal do surfe por envio de vídeo.";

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
  const submitHref = locale === "pt" ? (signedIn ? "/pt/enter" : "/pt/sign-up") : signedIn ? "/enter" : "/sign-up";
  const aboutHref = locale === "pt" ? "/pt/about" : "/about";
  const boards = THEMES.map((theme) => ({
    slug: theme.slug,
    name: locale === "pt" ? theme.namePt : theme.name,
    rows: fiveRows(editions.get(`${theme.slug}:${featured.category}:${featured.sex}`)?.values()),
  }));
  const title = locale === "pt" ? PT_TITLE : WHAT_IS_GSR.title;

  return (
    <>
      <section className="md:grid md:min-h-[calc(100vh-4.5rem)] md:grid-cols-2">
        <div className="relative">
          <div className="relative h-40 md:absolute md:inset-0 md:h-auto">
            <div className="absolute inset-0 bg-gradient-to-br from-[#0d3a48] via-[#14343a] to-[#07161c]" />
            <video
              className="absolute inset-0 h-full w-full object-cover"
              src="/demo-waves/ocean.mp4"
              poster="/demo-waves/ocean.jpg"
              autoPlay
              muted
              loop
              playsInline
            />
            <svg className="absolute inset-x-0 bottom-0 h-16 w-full text-foam/90 md:h-24" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
              <path fill="currentColor" d="M0 180c160-70 280-70 440 0s280 70 440 0 280-70 440 0 120 50 120 50v90H0z" />
              <path className="text-paper/30" fill="currentColor" d="M0 230c180-50 300-50 460 0s280 50 460 0 280-50 460 0 40 20 60 20v70H0z" />
            </svg>
          </div>
          <div className="relative px-5 py-4 md:flex md:h-full md:items-end md:px-10 md:pb-36 md:pt-14">
            <div className="md:text-[#f4efe6]">
              <h1 className="max-w-xl font-serif text-3xl leading-tight text-ink md:text-5xl md:text-[#f4efe6]">{title}</h1>
              <p className="mt-2 text-sm text-ink/75 md:text-[#f4efe6]/85">
                {status.open
                  ? t.seasonOpen
                  : locale === "pt"
                    ? `A Season One abre em ${status.date}. ${t.closedTest}`
                    : `Season One opens ${status.date}. ${t.closedTest}`}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href={submitHref} className="inline-flex min-h-12 items-center bg-ocean px-5 text-paper">
                  {locale === "pt" ? "Enviar sua onda" : "Submit your wave"}
                </Link>
                <Link
                  href="/judge"
                  className="inline-flex min-h-12 items-center border border-ocean px-5 text-ocean md:border-[#f4efe6] md:text-[#f4efe6]"
                >
                  {t.judge}
                </Link>
              </div>
            </div>
          </div>
        </div>
        <div className="bg-paper px-5 pb-4 pt-2 md:px-8 md:py-10">
          <ModalityTabs
            boards={boards}
            division={featured.label}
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
