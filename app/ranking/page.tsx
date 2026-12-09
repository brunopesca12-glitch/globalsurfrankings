import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import { WaveClip } from "@/components/WaveClip";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { ExampleNote, EXAMPLE_STILLS, FilterChip, ViewSwitch } from "@/components/light-ui";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { prisma } from "@/lib/db";
import { envelopeCopy, envelopeDownloadName, envelopedMediaHref, isEnvelopedPath, publicPlayback } from "@/lib/envelope";
import { shownEdition } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { editionLine } from "@/lib/panel";
import { formatPoints } from "@/lib/format";
import { PRESEASON_STAGING_LABEL, showPreseasonRanking } from "@/lib/staging-ranking-view";

export const metadata: Metadata = { title: "Rankings" };

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

/** Entries among the ranking clips that have an enveloped copy. A read failure just shows the originals. */
async function envelopedIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  try {
    const rows = await prisma.entryMedia.findMany({
      where: { entryId: { in: ids }, envelopedPath: { startsWith: "enveloped/" } },
      select: { entryId: true, envelopedPath: true },
    });
    return new Set(rows.filter((row) => isEnvelopedPath(row.envelopedPath)).map((row) => row.entryId));
  } catch {
    return new Set();
  }
}

function sorted(rows: Iterable<RankingRow> | undefined): RankingRow[] {
  return [...(rows ?? [])].sort(
    (a, b) => b.points - a.points || a.displayName.localeCompare(b.displayName, "en"),
  );
}

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; division?: string }>;
}) {
  const [editions, locale, query] = await Promise.all([rankings(), getLocale(), searchParams]);
  const t = copy(locale);
  const theme = THEMES.some((item) => item.slug === query.theme) ? query.theme! : THEMES[0]!.slug;
  const division = EDITIONS.some((item) => item.id === query.division) ? query.division! : EDITIONS[0]!.id;
  const edition = EDITIONS.find((item) => item.id === division) ?? EDITIONS[0]!;
  const themeName = (locale === "pt" ? THEMES.find((item) => item.slug === theme)?.namePt : THEMES.find((item) => item.slug === theme)?.name) ?? theme;
  const divisionName = shownEdition(editionLine(edition.category, edition.sex), locale);
  const rows = sorted(editions.get(`${theme}:${edition.category}:${edition.sex}`)?.values());
  const example = rows.length === 0;
  const withEnvelope = await envelopedIds(rows.flatMap((row) => (row.clipEntryId ? [row.clipEntryId] : [])));
  const base = keepPtPath("/ranking", locale);

  function href(nextTheme: string, nextDivision: string) {
    return `${base}?theme=${nextTheme}&division=${nextDivision}`;
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-5 px-4 py-6 md:px-10 md:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{t.rankings}</h1>
        <ViewSwitch locale={locale} active="ranking" />
      </div>
      <div className="flex gap-2 overflow-x-auto">
        {THEMES.map((item) => (
          <FilterChip key={item.slug} href={href(item.slug, division)} on={item.slug === theme}>
            {locale === "pt" ? item.namePt : item.name}
          </FilterChip>
        ))}
      </div>
      <div className="flex gap-1 overflow-x-auto text-sm">
        {EDITIONS.map((item) => {
          const on = item.id === division;
          const label = shownEdition(editionLine(item.category, item.sex), locale);
          return (
            <FilterChip key={item.id} href={href(theme, item.id)} on={on}>
              <span className={on ? "" : "border-transparent"}>{label}</span>
            </FilterChip>
          );
        })}
      </div>
      {showPreseasonRanking() ? (
        <p data-testid="staging-season-label" className="inline-block rounded bg-[#fff4d6] px-2.5 py-1 text-[13px] font-medium text-[#6b4e00]">
          {PRESEASON_STAGING_LABEL}
        </p>
      ) : null}
      {example ? <ExampleNote locale={locale} /> : null}
      <ol className="space-y-3">
        {example
          ? EXAMPLE_STILLS.map((src, index) => (
              <li key={src} className="flex items-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-3 md:gap-6 md:p-4">
                <span className="w-8 text-center font-serif text-2xl text-[#59636a] md:text-[32px]">{index + 1}</span>
                <span className="relative aspect-video w-[124px] shrink-0 overflow-hidden rounded-md md:w-[220px]">
                  <Image src={src} alt="" fill className="object-cover" sizes="(min-width: 768px) 220px, 124px" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-xl leading-tight md:text-[26px]">Surfer</span>
                  <span className="text-[13px] text-[#59636a] md:text-sm">
                    {themeName} · {divisionName}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-serif text-2xl leading-none md:text-[32px]">—</span>
                  <span className="text-[11px] uppercase tracking-wider text-[#59636a]">pts</span>
                </span>
              </li>
            ))
          : rows.map((row, index) => {
            const playback = publicPlayback(
              row.clipEntryId ?? "",
              Boolean(row.clipEntryId && withEnvelope.has(row.clipEntryId)),
              row.clipEntryId ? `/media/entries/${row.clipEntryId}` : null,
            );
            return (
              <li key={row.athleteId} className="flex items-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-3 md:gap-6 md:p-4">
                <span className="w-8 text-center font-serif text-2xl text-[#59636a] md:text-[32px]">{index + 1}</span>
                {row.clipEntryId ? (
                  <span className="block shrink-0 md:relative">
                  <span className={`relative block aspect-video w-[124px] overflow-hidden rounded-md bg-ocean md:w-[220px]`}>
                    <WaveClip
                      className="h-full w-full object-cover"
                      data-testid="ranking-clip"
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      hold
                      src={playback.src ?? `/media/entries/${row.clipEntryId}`}
                      surfPoster={playback.posterFrame}
                    />
                  </span>
                    {playback.enveloped ? <EnvelopeDownload entryId={row.clipEntryId} slug={row.slug} locale={locale} /> : null}
                  </span>
                ) : (
                  <span className="aspect-video w-[124px] shrink-0 rounded-md bg-[#d9dde0] md:w-[220px]" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-xl leading-tight md:text-[26px]">
                    <BoardName name={row.displayName} slug={row.slug} publicProfile={row.publicProfile} />
                  </span>
                  <span className="text-[13px] text-[#59636a] md:text-sm">
                    {themeName} · {divisionName}
                    {row.clipEntryId ? (
                      <>
                        {" · "}
                        <Link href={`/videos/${row.clipEntryId}`} className="text-ocean underline" data-testid="ranking-watch">
                          {locale === "pt" ? "Ver onda" : "Watch wave"}
                        </Link>
                        {withEnvelope.has(row.clipEntryId) ? (
                          <>
                            {" · "}
                            <a
                              href={envelopedMediaHref(row.clipEntryId, true)}
                              download={envelopeDownloadName(row.slug, row.clipEntryId)}
                              className="text-ocean underline"
                              data-testid="ranking-download"
                            >
                              {envelopeCopy(locale).download}
                            </a>
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-serif text-2xl leading-none md:text-[32px]">{formatPoints(row.points)}</span>
                  <span className="text-[11px] uppercase tracking-wider text-[#59636a]">pts</span>
                </span>
              </li>
            );
          })}
      </ol>
      {example ? null : (
        <p className="text-sm text-[#59636a]">
          {rows.length === 1 ? t.oneEntry : `${rows.length} ${t.entries}`}
        </p>
      )}
    </div>
  );
}
