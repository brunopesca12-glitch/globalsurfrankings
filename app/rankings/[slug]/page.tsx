import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FullRankingBoard } from "@/components/desktop/FullRankingBoard";
import { auth } from "@/lib/auth";
import { languageAlternates } from "@/lib/alternates";
import { getAthleteByUser, getSeasonRankings, listHashtagCounts } from "@/lib/data";
import { countriesInRows, resolveRankingSlug } from "@/lib/ranking-slug";
import { filterEditionsByCountry, rowsForResolvedSlug } from "@/lib/full-ranking";
import { getLocale } from "@/lib/locale";
import { annualTitle, overallAnnualTitle } from "@/lib/nomenclature";
import { themeBySlug, weightLabel } from "@/lib/catalogue";
import { readRankingDivision } from "@/lib/ranking-divisions";
import { readRankingCountry } from "@/lib/ranking-slug";
import { bestWaveForAthlete, loadPublishedWaves } from "@/lib/published-waves";

type Query = { division?: string; country?: string };

async function loadTags(): Promise<string[]> {
  try {
    return (await listHashtagCounts()).map((item) => item.tag);
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolveRankingSlug(slug, await loadTags());
  const title =
    resolved?.kind === "global"
      ? overallAnnualTitle()
      : resolved?.kind === "title"
        ? annualTitle(resolved.modality) || resolved.modality
        : resolved?.kind === "sub"
          ? `#${resolved.tag}`
          : "Rankings";
  return {
    title,
    alternates: languageAlternates(`/rankings/${slug}`),
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ slug }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const tags = await loadTags();
  const resolved = resolveRankingSlug(slug, tags);
  if (!resolved) notFound();

  const chosen = readRankingDivision(query.division, locale);
  const country = readRankingCountry(query.country);
  const [editions, session] = await Promise.all([
    getSeasonRankings().catch(() => new Map()),
    auth().catch(() => null),
  ]);
  const worldRows = rowsForResolvedSlug(resolved, editions, chosen.category, chosen.sex);
  const scoped = filterEditionsByCountry(editions, country);
  const published = await loadPublishedWaves();
  const rows = rowsForResolvedSlug(resolved, scoped, chosen.category, chosen.sex).map((row) => ({
    ...row,
    bestWave: row.publicProfile
      ? bestWaveForAthlete(published, row.athleteId, {
          modality: resolved.kind === "title" ? resolved.modality : undefined,
          category: chosen.category,
          sex: chosen.sex,
        })
      : null,
  }));
  const viewer =
    session?.user?.id ? ((await getAthleteByUser(session.user.id).catch(() => null))?.id ?? null) : null;
  const title =
    resolved.kind === "global"
      ? overallAnnualTitle()
      : resolved.kind === "title"
        ? annualTitle(resolved.modality) || resolved.modality
        : `#${resolved.tag}`;

  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0" data-ranking-family={resolved.kind}>
      <FullRankingBoard
        locale={locale}
        slug={resolved.slug}
        title={title}
        family={resolved.kind}
        rows={rows}
        division={chosen.id}
        country={country}
        countries={countriesInRows(worldRows)}
        viewerAthleteId={viewer}
        oneLiner={resolved.kind === "title" ? (locale === "pt" ? themeBySlug(resolved.modality)?.oneLinerPt : themeBySlug(resolved.modality)?.oneLiner) : undefined}
        weightLabel={resolved.kind === "title" ? weightLabel(themeBySlug(resolved.modality)?.weight ?? 1) : undefined}
      />
    </div>
  );
}
