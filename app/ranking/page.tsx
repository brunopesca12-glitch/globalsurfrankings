import type { Metadata } from "next";
import Link from "next/link";
import { FiveList } from "@/components/TopFive";
import { auth } from "@/lib/auth";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { editionDivision, waveSubmitHref } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { seasonStatus } from "@/lib/season-status";
import { fiveRows } from "@/lib/top-five";

export const metadata: Metadata = { title: "Rankings" };

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

export default async function RankingPage() {
  const [editions, locale, session] = await Promise.all([
    rankings(),
    getLocale(),
    auth().catch(() => null),
  ]);
  const t = copy(locale);
  const status = seasonStatus(new Date(), locale);
  const submitHref = waveSubmitHref(locale, Boolean(session?.user));

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 md:py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.rankingKicker}</p>
      <h1 className="mt-2 font-serif text-4xl md:text-5xl">{t.rankingTitle}</h1>
      <p className="mt-3 text-sm text-ink/70">
        {status.open
          ? t.seasonOpen
          : locale === "pt"
            ? `A Season One abre em ${status.date}`
            : `Season One opens ${status.date}`}
      </p>
      <div className="mt-8 space-y-12">
        {THEMES.map((theme) => (
          <section key={theme.slug} id={theme.slug}>
            <h2 className="font-serif text-3xl md:text-4xl">
              <Link href={`/board/${theme.slug}`} className="hover:text-ocean">
                {locale === "pt" ? theme.namePt : theme.name}
              </Link>
            </h2>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              {EDITIONS.map((edition) => (
                <section key={edition.id} id={`${theme.slug}-${edition.id}`}>
                  <FiveList
                    rows={fiveRows(editions.get(`${theme.slug}:${edition.category}:${edition.sex}`)?.values())}
                    title={locale === "pt" ? theme.namePt : theme.name}
                    division={editionDivision(edition, locale)}
                    slotOpen={t.slotOpen}
                    beFirst={t.beFirst}
                    submitHref={submitHref}
                  />
                </section>
              ))}
            </div>
          </section>
        ))}
      </div>
      {status.open ? null : <p className="mt-12 text-xs text-ink/65">{t.closedTest}</p>}
    </div>
  );
}
