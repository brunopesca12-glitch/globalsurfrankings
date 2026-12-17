import { FilterChip } from "@/components/light-ui";
import { LocaleHref } from "@/components/LocaleSwitch";
import { RankingColumn } from "@/components/RankingColumn";
import type { RankingRow } from "@/lib/data";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { sortRanking, topTen } from "@/lib/ranking-columns";
import {
  HOME_RANKINGS_ANCHOR,
  rankingDivisions,
  rankingModalities,
  readRankingDivision,
} from "@/lib/ranking-divisions";
import { preseasonStagingLabel, showPreseasonRanking } from "@/lib/staging-ranking-view";

/**
 * Rankings section (item 8, PACOTE_DEV_PENDENTE.md line 452): "depois dos vídeos, aparece a seção
 * Rankings com os rankings de todas as modalidades, mesmo vazios. Filtro por divisão [...], padrão
 * Open men. [...] a página /rankings passa a ser isso também."
 * Used by the Home (after the videos) and by /ranking and /pt/ranking.
 */
export function RankingsSection({
  locale,
  editions,
  division,
  viewer = null,
  basePath,
  heading = "h2",
}: {
  locale: Locale;
  editions: Map<string, Map<string, RankingRow>>;
  division?: string;
  viewer?: string | null;
  /** Page the division filter links to: "/" or "/pt" on the Home, "/ranking" or "/pt/ranking" on the rankings page. */
  basePath: string;
  heading?: "h1" | "h2";
}) {
  const chosen = readRankingDivision(division, locale);
  const divisions = rankingDivisions(locale);
  const columns = rankingModalities().map((modality) => ({
    ...modality,
    rows: sortRanking(editions.get(modality.slug + ":" + chosen.category + ":" + chosen.sex)?.values()),
  }));
  const see = locale === "pt" ? "Ver ranking completo" : "See full ranking";
  const empty = locale === "pt" ? "Ninguém pontuou ainda." : "No points yet.";
  const rankingBase = keepPtPath("/ranking", locale);
  const Title = heading;
  const filterBase = basePath === "/" ? "" : basePath;

  return (
    <section
      id={HOME_RANKINGS_ANCHOR}
      data-testid="rankings-section"
      data-division={chosen.id}
      className="mx-auto max-w-[1320px] scroll-mt-24 space-y-5 px-4 py-10 md:px-10 md:py-14"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Title className="font-serif text-[36px] leading-none md:text-[48px]">Rankings</Title>
        <LocaleHref href="/hashboards" className="text-sm font-semibold text-[#3f6b00]">
          {locale === "pt" ? "Sub-rankings" : "Sub-rankings"}
        </LocaleHref>
      </div>
      <p className="text-sm text-[#59636a]">
        {locale === "pt"
          ? "Tabelas da temporada, por modalidade e divisão. A semana é um filtro dentro de cada modalidade."
          : "Season standings, by modality and division. The week is a filter inside each modality."}
      </p>
      <nav aria-label={locale === "pt" ? "Divisão" : "Division"} data-testid="rankings-division-filter" className="flex gap-1 overflow-x-auto text-sm">
        {divisions.map((item) => (
          <FilterChip
            key={item.id}
            href={filterBase + "?division=" + item.id + "#" + HOME_RANKINGS_ANCHOR}
            on={item.id === chosen.id}
          >
            {item.label}
          </FilterChip>
        ))}
      </nav>
      {showPreseasonRanking() ? (
        <p data-testid="staging-season-label" className="inline-block rounded bg-[#fff4d6] px-2.5 py-1 text-[13px] font-medium text-[#6b4e00]">
          {preseasonStagingLabel(locale)}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3" data-testid="rankings-modalities">
        {columns.map((column) => {
          const { top, mine } = topTen(column.rows, viewer);
          return (
            <RankingColumn
              key={column.slug}
              testId={"rankings-modality-" + column.slug}
              title={column.name}
              subtitle={chosen.label}
              rows={top}
              mine={mine}
              seeHref={column.rows.length > 0 ? rankingBase + "?theme=" + column.slug + "&division=" + chosen.id : undefined}
              seeLabel={column.rows.length > 0 ? see : undefined}
              emptyLabel={empty}
            />
          );
        })}
      </div>
    </section>
  );
}
