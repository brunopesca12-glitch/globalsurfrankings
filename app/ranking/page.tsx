import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import { WaveClip } from "@/components/WaveClip";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { annualTitle, modalityButtonLabel, overallAnnualTitle } from "@/lib/nomenclature";
import { ExampleNote, EXAMPLE_STILLS, FilterChip } from "@/components/light-ui";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { prisma } from "@/lib/db";
import { envelopeCopy, envelopeDownloadName, envelopedMediaHref, isEnvelopedPath, publicPlayback } from "@/lib/envelope";
import { publicOriginalAllowed } from "@/lib/publication-audio";
import { shownEdition } from "@/lib/edition-label";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { editionLine } from "@/lib/panel";
import { formatPoints } from "@/lib/format";
import { preseasonStagingLabel, showPreseasonRanking } from "@/lib/staging-ranking-view";
import { RankingColumn } from "@/components/RankingColumn";
import { RankingsSection } from "@/components/RankingsSection";
import { getAthleteByUser } from "@/lib/data";
import { filterByHashtag, sortRanking, topTen, WORLD_BOARD, worldRanking } from "@/lib/ranking-columns";
import { rankingDivisions, readRankingDivision } from "@/lib/ranking-divisions";
import { normalizeHashtag } from "@/lib/leaderboard";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { weekSchedule } from "@/lib/week-close-copy";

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

async function clipCreatedAt(ids: string[]): Promise<Map<string, Date>> {
  if (ids.length === 0) return new Map();
  try {
    const rows = await prisma.entry.findMany({ where: { id: { in: ids } }, select: { id: true, createdAt: true } });
    return new Map(rows.map((row) => [row.id, row.createdAt]));
  } catch {
    return new Map();
  }
}

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; division?: string; tag?: string }>;
}) {
  const [editions, locale, query] = await Promise.all([rankings(), getLocale(), searchParams]);
  const t = copy(locale);
  const divisions = rankingDivisions(locale);
  // Items 8, 9, 9b, 9c: every Season One division, men and women. Default Open men.
  const chosenDivision = readRankingDivision(query.division, locale);
  const division = chosenDivision.id;
  const edition = chosenDivision;
  const divisionName = chosenDivision.label;
  const world = worldRanking(editions, edition.category, edition.sex);
  // Overall annual ranking title (Bruno 15/12 13:59): "Global Surfer of the Year". No Leaderboard Sponsor yet.
  const worldName = overallAnnualTitle();
  if (!query.theme) {
    // Item 8 (PACOTE_DEV_PENDENTE.md line 452): the rankings page is the same view as the Home Rankings section.
    return (
      <RankingsSection
        locale={locale}
        editions={editions}
        division={division}
        viewer={await viewerAthleteId()}
        basePath={keepPtPath("/ranking", locale)}
        heading="h1"
      />
    );
  }
  if (LEGACY_OVERVIEW) {
    return (
      <RankingOverview
        locale={locale}
        editions={editions}
        division={division}
        tag={query.tag ?? ""}
        worldName={worldName}
        title={t.rankings}
      />
    );
  }
  const isWorld = query.theme === WORLD_BOARD;
  const theme = isWorld ? WORLD_BOARD : THEMES.some((item) => item.slug === query.theme) ? query.theme! : THEMES[0]!.slug;
  const themeName = isWorld
    ? worldName
    : ((locale === "pt" ? THEMES.find((item) => item.slug === theme)?.namePt : THEMES.find((item) => item.slug === theme)?.name) ?? theme);
  const rows = isWorld ? world : sortRanking(editions.get(`${theme}:${edition.category}:${edition.sex}`)?.values());
  const example = rows.length === 0;
  const clipIds = rows.flatMap((row) => (row.clipEntryId ? [row.clipEntryId] : []));
  const withEnvelope = await envelopedIds(clipIds);
  const created = await clipCreatedAt(clipIds);
  const base = keepPtPath("/ranking", locale);

  function href(nextTheme: string, nextDivision: string) {
    return `${base}?theme=${nextTheme}&division=${nextDivision}`;
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-5 px-4 py-6 md:px-10 md:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{t.rankings}</h1>
          <p className="mt-2 text-[13px] text-[#59636a]" data-testid="week-schedule">
            {weekSchedule(locale)}
          </p>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto">
        <FilterChip href={href(WORLD_BOARD, division)} on={isWorld}>
          {worldName}
        </FilterChip>
        {THEMES.map((item) => (
          <FilterChip key={item.slug} href={href(item.slug, division)} on={item.slug === theme}>
            {/* Platform buttons: column 1, raw modality (Bruno 15/12 13:59, 14:08). */}
            {modalityButtonLabel(item.slug, locale === "pt" ? item.namePt : item.name)}
          </FilterChip>
        ))}
      </div>
      <div className="flex gap-1 overflow-x-auto text-sm">
        {divisions.map((item) => {
          const on = item.id === division;
          const label = item.label;
          return (
            <FilterChip key={item.id} href={href(theme, item.id)} on={on}>
              <span className={on ? "" : "border-transparent"}>{label}</span>
            </FilterChip>
          );
        })}
      </div>
      {showPreseasonRanking() ? (
        <p data-testid="staging-season-label" className="inline-block rounded bg-[#fff4d6] px-2.5 py-1 text-[13px] font-medium text-[#6b4e00]">
          {preseasonStagingLabel(locale)}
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
            const enveloped = Boolean(row.clipEntryId && withEnvelope.has(row.clipEntryId));
            const playback = publicPlayback(
              row.clipEntryId ?? "",
              enveloped,
              row.clipEntryId ? `/media/entries/${row.clipEntryId}` : null,
              row.clipEntryId
                ? publicOriginalAllowed({
                    entryId: row.clipEntryId,
                    createdAt: created.get(row.clipEntryId) ?? null,
                    enveloped,
                  })
                : true,
            );
            return (
              <li key={row.athleteId} className="flex items-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-3 md:gap-6 md:p-4">
                <span className="w-8 text-center font-serif text-2xl text-[#59636a] md:text-[32px]">{index + 1}</span>
                {row.clipEntryId ? (
                  <span className="block shrink-0 md:relative">
                  <span className={`relative block aspect-video w-[124px] overflow-hidden rounded-md bg-ocean md:w-[220px]`}>
                    {playback.src ? (
                      <WaveClip
                        className="h-full w-full object-cover"
                        data-testid="ranking-clip"
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        hold
                        src={playback.src}
                        surfPoster={playback.posterFrame}
                      />
                    ) : null}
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
                        <Link href={`/waves/${row.clipEntryId}`} className="text-ocean underline" data-testid="ranking-watch">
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

async function viewerAthleteId(): Promise<string | null> {
  try {
    // Loaded on demand: the full-ranking view never needs the session (and its tests run without next/server).
    const { auth } = await import("@/lib/auth");
    const session = await auth();
    if (!session?.user?.id) return null;
    return (await getAthleteByUser(session.user.id))?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Rankings overview (Bruno 08/12 22:49 + 09/12 10:02): rankings of different boards side by side,
 * three per row, top ten each, name and points only, the Season World Ranking always first and
 * highlighted. Each column links to its full ranking, where the clips and the envelope play.
 */
/** Replaced by RankingsSection on /ranking (item 8, 15/12). Kept unrendered; only LEGACY_OVERVIEW would show it. */
const LEGACY_OVERVIEW = false;

async function RankingOverview({
  locale,
  editions,
  division,
  tag,
  worldName,
  title,
}: {
  locale: "en" | "pt";
  editions: Map<string, Map<string, RankingRow>>;
  division: string;
  tag: string;
  worldName: string;
  title: string;
}) {
  const edition = EDITIONS.find((item) => item.id === division) ?? EDITIONS[0]!;
  const divisionName = shownEdition(editionLine(edition.category, edition.sex), locale);
  const base = keepPtPath("/ranking", locale);
  const viewer = await viewerAthleteId();
  const requestedTag = normalizeHashtag(tag);
  const cleanTag = requestedTag && isPublicSubrankingTag(requestedTag) ? requestedTag : "";
  const boards = [
    { slug: WORLD_BOARD, name: worldName, rows: worldRanking(editions, edition.category, edition.sex) },
    ...THEMES.map((theme) => ({
      slug: theme.slug,
      // Opened annual ranking titles, column 3 (Bruno 15/12 13:59, 14:08). No Leaderboard Sponsor yet.
      name: annualTitle(theme.slug) || (locale === "pt" ? theme.namePt : theme.name),
      rows: sortRanking(editions.get(`${theme.slug}:${edition.category}:${edition.sex}`)?.values()),
    })),
  ];
  const see = locale === "pt" ? "Ver ranking completo" : "See full ranking";
  const empty = locale === "pt" ? "Ninguém pontuou ainda." : "No points yet.";
  return (
    <div className="mx-auto max-w-[1100px] space-y-5 px-4 py-6 md:px-10 md:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{title}</h1>
          <p className="mt-1 text-[13px] text-[#59636a]">
            {locale === "pt" ? "Rankings lado a lado · top 10 de cada" : "Rankings side by side · top 10 of each"}
          </p>
          <p className="mt-1 text-[13px] text-[#59636a]" data-testid="week-schedule">
            {weekSchedule(locale)}
          </p>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto text-sm">
        {EDITIONS.map((item) => (
          <FilterChip key={item.id} href={`${base}?division=${item.id}${cleanTag ? `&tag=${cleanTag}` : ""}`} on={item.id === edition.id}>
            {shownEdition(editionLine(item.category, item.sex), locale)}
          </FilterChip>
        ))}
      </div>
      <form method="get" action={base} className="flex flex-wrap items-center gap-2" data-testid="ranking-hashtag-form">
        <input type="hidden" name="division" value={edition.id} />
        <label className="sr-only" htmlFor="ranking-tag">Hashtag</label>
        <input
          id="ranking-tag"
          name="tag"
          defaultValue={cleanTag ? `#${cleanTag}` : ""}
          placeholder={locale === "pt" ? "#sua hashtag" : "#your hashtag"}
          className="min-h-11 w-56 rounded-md border border-[#d9dde0] bg-white px-3 text-sm"
        />
        <button type="submit" className="min-h-11 rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-4 text-sm font-semibold">
          {locale === "pt" ? "Filtrar" : "Filter"}
        </button>
        {cleanTag ? (
          <a href={`${base}?division=${edition.id}`} className="text-sm text-[#3f6b00] underline">
            {locale === "pt" ? "Limpar" : "Clear"}
          </a>
        ) : null}
      </form>
      {showPreseasonRanking() ? (
        <p data-testid="staging-season-label" className="inline-block rounded bg-[#fff4d6] px-2.5 py-1 text-[13px] font-medium text-[#6b4e00]">
          {preseasonStagingLabel(locale)}
        </p>
      ) : null}
      {/* Kai 09/12 12:32: three columns, the Global ranking first and highlighted; every modality stays reachable below. */}
      <div className="grid gap-4 md:grid-cols-3" data-testid="ranking-columns">
        {boards.slice(0, 3).map((board) => {
          const { top, mine } = topTen(cleanTag ? filterByHashtag(board.rows, cleanTag) : board.rows, viewer);
          return (
            <RankingColumn
              key={board.slug}
              testId={`ranking-column-${board.slug}`}
              title={board.name}
              subtitle={cleanTag ? `${divisionName} · #${cleanTag}` : divisionName}
              rows={top}
              mine={mine}
              highlight={board.slug === WORLD_BOARD}
              seeHref={`${base}?theme=${board.slug}&division=${edition.id}`}
              seeLabel={see}
              emptyLabel={empty}
            />
          );
        })}
      </div>
      <nav aria-label={locale === "pt" ? "Rankings por modalidade" : "Rankings by modality"} data-testid="ranking-modalities" className="border-t border-[#d9dde0] pt-5">
        <h2 className="font-serif text-[24px] uppercase leading-tight">
          {locale === "pt" ? "Rankings por modalidade" : "Rankings by modality"}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {boards.slice(1).map((board) => (
            <li key={board.slug}>
              <a
                href={`${base}?theme=${board.slug}&division=${edition.id}${cleanTag ? `&tag=${cleanTag}` : ""}`}
                className="inline-flex min-h-11 items-center rounded-md border border-[#d9dde0] bg-white px-3 hover:border-[#3f6b00]"
              >
                {modalityButtonLabel(board.slug, board.name)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
