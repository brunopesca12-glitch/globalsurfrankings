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
      <section className="grid md:min-h-[calc(100vh-4.5rem)] md:grid-cols-2">
        <div className="relative flex min-h-[46vh] items-end md:min-h-full">
          <div className="absolute inset-0 bg-gradient-to-br from-[#0d3a48] via-[#14343a] to-[#07161c]" />
          <video
            className="absolute inset-0 h-full w-full object-cover"
            src="/demo-waves/ocean.mp4"
            autoPlay
            muted
            loop
            playsInline
          />
          <div className="absolute inset-0 bg-[#07161c]/45" />
          <div className="relative w-full px-5 py-8 text-[#f4efe6] md:px-10 md:py-14">
            <p className="text-xs uppercase tracking-[0.22em] text-[#e6d3b0]">{t.waveOfWeek}</p>
            <h1 className="mt-2 max-w-xl font-serif text-4xl leading-tight md:text-6xl">{title}</h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#f4efe6]/85">
              {status.open
                ? t.seasonOpen
                : locale === "pt"
                  ? `A Season One abre em ${status.date}. ${status.days} ${t.days}. ${t.closedTest}`
                  : `Season One opens ${status.date}. ${status.days} ${t.days}. ${t.closedTest}`}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={submitHref} className="inline-flex min-h-12 items-center bg-ocean px-5 text-paper">
                {locale === "pt" ? "Enviar sua onda" : "Submit your wave"}
              </Link>
              <Link href="/judge" className="inline-flex min-h-12 items-center border border-[#f4efe6] px-5">
                {t.judge}
              </Link>
            </div>
          </div>
        </div>
        <div className="bg-paper px-5 py-6 md:px-8 md:py-10">
          <ModalityTabs
            boards={boards}
            slotOpen={t.slotOpen}
            beFirst={t.beFirst}
            submitHref={submitHref}
            topFive={`${t.topFive} · ${featured.label}`}
          />
          <p className="mt-4 text-sm">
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
