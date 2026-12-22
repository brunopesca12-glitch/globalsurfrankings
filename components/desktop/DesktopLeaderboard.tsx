import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import { FoundingPresenterStrip, PresentedBySuffix } from "@/components/desktop/FoundingPresenterMark";
import { EveryTitleStrip } from "@/components/desktop/EveryTitleStrip";
import { SubrankingsSection } from "@/components/desktop/SubrankingsSection";
import { ThisWeekSection } from "@/components/desktop/ThisWeekSection";
import type { RankingRow } from "@/lib/data";
import {
  GLOBAL_THEME,
  globalTable,
  isGlobalTheme,
  LEADERBOARD_TITLE,
  modalityWeekTable,
  readModalityTheme,
  seasonBoardWeekCount,
  topFive,
  weekInProgress,
  type WeekPoint,
} from "@/lib/desktop-leaderboard";
import { countriesInRows, GLOBAL_RANKING_SLUG, rankingCopy, rankingPagePath, readRankingCountry, titleRankingSlug } from "@/lib/ranking-slug";
import { filterEditionsByCountry, HOME_GLOBAL_SLICE } from "@/lib/full-ranking";
import { countryName } from "@/lib/countries";
import { formatPoints } from "@/lib/format";
import type { FoundingPresenter } from "@/lib/founding-presenter";
import { annualTitle, modalityButtonLabel, NOMENCLATURE } from "@/lib/nomenclature";
import { rankingDivisions, readRankingDivision } from "@/lib/ranking-divisions";
import { PRESEASON, SEASON_ONE } from "@/lib/seasons";
import { preseasonStagingLabel, showPreseasonRanking } from "@/lib/staging-ranking-view";
import { weekSchedule } from "@/lib/week-close-copy";
import { emptyThisWeekBoard, type ThisWeekBoard } from "@/lib/published-waves";
import type { Locale } from "@/lib/locale-path";
import { OCEAN_THEMES, POOL_THEMES, themeBySlug, weightLabel } from "@/lib/catalogue";
import type { SubRankingsHomeData } from "@/lib/subranking-board";

const tabOn = "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]";
const modalityOff = "border-[#d4ef9a] bg-[#f3ffd6] text-[#0b0d0e]";
const divisionOff = "border-[#e3e6e8] bg-[#f3f5f6] text-[#0b0d0e]";

function points(value: number): string {
  return value > 0 ? formatPoints(value) : "–";
}

function breakdownTitle(cells: { slug: string; points: number; weight: number; weighted: number }[]): string {
  return cells
    .filter((cell) => cell.points > 0)
    .map((cell) => `${modalityButtonLabel(cell.slug)} ${formatPoints(cell.points)} ${weightLabel(cell.weight)} = ${formatPoints(cell.weighted)}`)
    .join(" · ");
}

export function DesktopLeaderboard({
  locale,
  editions,
  weekPoints,
  division,
  theme,
  country,
  signedIn: _signedIn,
  presenter,
  now = new Date(),
  thisWeek,
  thisWeekDivision,
  subrankings = {
    featuredSpots: [],
    featuredCrews: [],
    yoursSpots: [],
    yoursCrews: [],
    signedIn: false,
    hasMembership: false,
    panels: {},
    defaultTag: null,
    viewerDivision: "OPEN_M",
    searchItems: [],
  },
}: {
  locale: Locale;
  editions: Map<string, Map<string, RankingRow>>;
  weekPoints: WeekPoint[];
  tags?: { tag: string; participants: number }[];
  division?: string;
  theme?: string;
  country?: string;
  signedIn: boolean;
  presenter: FoundingPresenter | null;
  now?: Date;
  thisWeek?: ThisWeekBoard;
  thisWeekDivision?: string;
  subrankings?: SubRankingsHomeData;
}) {
  const pt = locale === "pt";
  const chosen = readRankingDivision(division, locale);
  const chosenCountry = readRankingCountry(country);
  const divisions = rankingDivisions(locale).filter((item) => {
    const modality = readModalityTheme(theme);
    if (!modality) return true;
    const def = themeBySlug(modality);
    return def ? (def.categories as readonly string[]).includes(item.category) : true;
  });
  const scoped = filterEditionsByCountry(editions, chosenCountry);
  const modality = readModalityTheme(theme);
  const global = isGlobalTheme(theme) || !modality;
  const preseason = showPreseasonRanking();
  const startsOn = preseason ? PRESEASON.startsOn : SEASON_ONE.startsOn;
  const endsOn = preseason ? PRESEASON.endsOn : SEASON_ONE.endsOn;
  const weekCount = seasonBoardWeekCount(startsOn, endsOn);
  const currentWeek = weekInProgress(now, startsOn, endsOn);
  const allRows = global ? globalTable(scoped, chosen.category, chosen.sex) : [];
  const rows = allRows.slice(0, HOME_GLOBAL_SLICE);
  const weekRows = modality ? modalityWeekTable(scoped, modality, chosen.category, chosen.sex, weekPoints, weekCount) : [];
  const title = global ? LEADERBOARD_TITLE : annualTitle(modality!) || modality!;
  const home = pt ? "/pt" : "/";
  const league = pt ? "/pt/league" : "/league";
  const copy = rankingCopy(locale);
  const empty = copy.empty;
  const countryChoices = countriesInRows(
    global
      ? globalTable(editions, chosen.category, chosen.sex)
      : modalityWeekTable(editions, modality!, chosen.category, chosen.sex, weekPoints, weekCount),
  );
  const fullQuery = { division: chosen.id, country: chosenCountry || undefined };
  const globalFullHref = rankingPagePath(GLOBAL_RANKING_SLUG, locale, fullQuery);
  const themeDef = modality ? themeBySlug(modality) : null;

  function boardHref(nextTheme: string, nextDivision: string, nextCountry = chosenCountry) {
    const params = new URLSearchParams();
    if (nextDivision !== "OPEN_M") params.set("division", nextDivision);
    if (nextTheme !== GLOBAL_THEME) params.set("theme", nextTheme);
    if (nextCountry) params.set("country", nextCountry);
    const query = params.toString();
    return query ? `${home}?${query}` : home;
  }

  return (
    <div data-testid="desktop-leaderboard">
      <FoundingPresenterStrip presenter={presenter} />
      <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-20 md:py-10">
        <h1 data-testid="leaderboard-title" className="font-serif text-[40px] leading-none md:text-[64px]">
          {title}
        </h1>
        <PresentedBySuffix presenter={presenter} locale={locale} />
        {themeDef ? (
          <p className="mt-3 max-w-3xl text-[16px] text-[#59636a]" data-testid="modality-oneliner">
            {locale === "pt" ? themeDef.oneLinerPt : themeDef.oneLiner}{" "}
            <span className="font-semibold text-[#0b0d0e]">
              Weight in Global Surfer of the Year: {weightLabel(themeDef.weight)}
            </span>
          </p>
        ) : null}
        <p className="mt-3">
          <Link href={league} data-testid="what-is-gsr" className="text-[18px] font-semibold text-[#3f6b00]">
            {pt ? "O que é a GSR? →" : "What is GSR? →"}
          </Link>
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-2" data-testid="leaderboard-tabs" role="tablist">
          <Link href={boardHref(GLOBAL_THEME, chosen.id)} role="tab" aria-selected={global} className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-[16px] ${global ? tabOn : modalityOff}`}>
            {LEADERBOARD_TITLE}
          </Link>
          {OCEAN_THEMES.map((item) => {
            const on = item.slug === modality;
            return (
              <Link
                key={item.slug}
                href={boardHref(item.slug, chosen.id)}
                role="tab"
                aria-selected={on}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-[16px] ${on ? tabOn : modalityOff}`}
              >
                {modalityButtonLabel(item.slug)}
              </Link>
            );
          })}
          <span data-testid="modality-ocean-pool-split" className="mx-1 hidden h-8 w-px bg-[#0b0d0e] sm:inline-block" aria-hidden="true" />
          {POOL_THEMES.map((item) => {
            const on = item.slug === modality;
            return (
              <Link
                key={item.slug}
                href={boardHref(item.slug, chosen.id)}
                role="tab"
                aria-selected={on}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-[16px] ${on ? tabOn : modalityOff}`}
              >
                {modalityButtonLabel(item.slug)}
              </Link>
            );
          })}
        </div>

        <div data-testid="leaderboard-scope" className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2" data-testid="leaderboard-divisions">
            {divisions.map((item) => {
              const on = item.id === chosen.id;
              return (
                <Link
                  key={item.id}
                  href={boardHref(global ? GLOBAL_THEME : modality!, item.id)}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${on ? tabOn : divisionOff}`}
                  aria-current={on ? "true" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2" data-testid="leaderboard-countries" aria-label={copy.country}>
            <Link
              href={boardHref(global ? GLOBAL_THEME : modality!, chosen.id, "")}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${!chosenCountry ? tabOn : divisionOff}`}
              aria-current={!chosenCountry ? "true" : undefined}
            >
              {copy.world}
            </Link>
            {countryChoices.map((code) => {
              const on = code === chosenCountry;
              return (
                <Link
                  key={code}
                  href={boardHref(global ? GLOBAL_THEME : modality!, chosen.id, code)}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${on ? tabOn : divisionOff}`}
                  aria-current={on ? "true" : undefined}
                >
                  {countryName(code, locale)}
                </Link>
              );
            })}
          </div>
          <p className="text-[16px] text-[#59636a]" data-testid="week-schedule">
            {weekSchedule(locale)}
          </p>
          {preseason ? (
            <p data-testid="staging-season-label" className="inline-block rounded bg-[#fff4d6] px-2.5 py-1 text-[13px] font-medium text-[#6b4e00]">
              {preseasonStagingLabel(locale)}
            </p>
          ) : null}
        </div>

        <div className="mt-6 overflow-x-auto">
          {global ? (
            <table data-testid="global-table" className="w-full min-w-[520px] border-collapse text-left">
              <thead>
                <tr className="h-[52px] border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.12em] text-[#59636a]">
                  <th className="pr-3 font-medium">#</th>
                  <th className="pr-4 font-medium">{pt ? "Atleta" : "Athlete"}</th>
                  <th className="pl-3 text-right font-medium">{pt ? "Total" : "Total"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr className="h-[52px]">
                    <td colSpan={3} className="text-[18px] text-[#59636a]">
                      {empty}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.athleteId} className="h-[52px] border-b border-[#d9dde0]" data-strongest={row.strongest ?? ""}>
                      <td className="pr-3 text-[19px] tabular-nums" data-testid="leaderboard-place">
                        {row.place}
                      </td>
                      <td className="pr-4 text-[19px]">
                        <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} locale={locale} />
                      </td>
                      <td className="pl-3 text-right text-[22px]" title={breakdownTitle(row.cells)} data-testid="global-total">
                        {points(row.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table data-testid="modality-table" className="w-max min-w-full border-collapse text-left">
              <thead>
                <tr className="h-[52px] border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.08em] text-[#59636a]">
                  <th className="pr-3 font-medium">#</th>
                  <th className="pr-4 font-medium">{pt ? "Atleta" : "Athlete"}</th>
                  {Array.from({ length: weekCount }, (_, index) => {
                    const week = index + 1;
                    const live = week === currentWeek;
                    return (
                      <th key={week} className="px-2 text-right font-medium" data-week={week}>
                        W{week}
                        {live ? (
                          <span data-testid="week-in-progress" className="mt-0.5 block text-[11px] normal-case tracking-normal text-[#3f6b00]">
                            {pt ? "em andamento" : "in progress"}
                          </span>
                        ) : null}
                      </th>
                    );
                  })}
                  <th className="pl-3 text-right font-medium">{pt ? "Total" : "Total"}</th>
                </tr>
              </thead>
              <tbody>
                {weekRows.length === 0 ? (
                  <tr className="h-[52px]">
                    <td colSpan={weekCount + 3} className="text-[18px] text-[#59636a]">
                      {empty}
                    </td>
                  </tr>
                ) : (
                  weekRows.map((row) => (
                    <tr key={row.athleteId} className="h-[52px] border-b border-[#d9dde0]" data-top10={row.topTen ? "true" : "false"}>
                      <td className="pr-3 text-[19px] tabular-nums" data-testid="leaderboard-place">
                        {row.place}
                      </td>
                      <td className={`pr-4 text-[19px] ${row.topTen ? "font-bold" : ""}`}>
                        <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} locale={locale} />
                      </td>
                      {row.weeks.map((value, index) => (
                        <td key={index} className="px-2 text-right text-[16px]">
                          {points(value)}
                        </td>
                      ))}
                      <td className="pl-3 text-right text-[22px]">{points(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {global ? (
          <p className="mt-5">
            <Link
              href={globalFullHref}
              data-testid="global-full-ranking"
              className="inline-flex min-h-11 items-center rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-4 text-[16px] font-semibold text-[#0b0d0e]"
            >
              {copy.viewFullCount(allRows.length)}
            </Link>
          </p>
        ) : (
          <p className="mt-5">
            <Link
              href={rankingPagePath(titleRankingSlug(modality!), locale, fullQuery)}
              data-testid="modality-full-ranking"
              className="inline-flex min-h-11 items-center rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-4 text-[16px] font-semibold text-[#0b0d0e]"
            >
              {copy.viewFullCount(weekRows.length)}
            </Link>
          </p>
        )}

        <SubrankingsSection locale={locale} data={subrankings} />

        <section className="mt-16" data-testid="every-title">
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Cada título" : "Every title"}</h2>
          <EveryTitleStrip locale={locale}>
            {NOMENCLATURE.map((item) => {
              const five = topFive(scoped, item.slug, chosen.category, chosen.sex);
              const titleHref = rankingPagePath(titleRankingSlug(item.slug), locale, fullQuery);
              return (
                <article
                  key={item.slug}
                  data-testid={`title-card-${item.slug}`}
                  className="w-[280px] shrink-0 rounded-[14px] border border-[#d9dde0] bg-white p-4"
                >
                  <h3 className="font-serif text-[22px] leading-tight">
                    <Link href={titleHref} data-testid={`title-card-link-${item.slug}`} className="hover:text-[#3f6b00]">
                      {annualTitle(item.slug)}
                    </Link>
                  </h3>
                  {presenter ? (
                    <p className="mt-1 text-[12px] tracking-[0.12em] text-[#0b0d0e]">
                      {pt ? "APRESENTADO POR" : "PRESENTED BY"}{" "}
                      <span className="underline decoration-2 underline-offset-2" style={{ textDecorationColor: presenter.color }}>
                        {presenter.name}
                      </span>
                    </p>
                  ) : null}
                  <ol className="mt-3 space-y-1">
                    {five.length === 0 ? (
                      <li className="text-[16px] text-[#59636a]">{empty}</li>
                    ) : (
                      five.map((athlete, index) => (
                        <li key={athlete.athleteId} className="flex h-[32px] items-center justify-between gap-2 text-[16px]">
                          <span className="truncate">
                            {index + 1}. <BoardName name={athlete.displayName} slug={athlete.slug} publicProfile={athlete.publicProfile} locale={locale} />
                          </span>
                          <span>{formatPoints(athlete.points)}</span>
                        </li>
                      ))
                    )}
                  </ol>
                  <p className="mt-3">
                    <Link href={titleHref} data-testid={`title-card-full-${item.slug}`} className="text-[14px] text-[#3f6b00] underline">
                      {copy.viewFull}
                    </Link>
                  </p>
                </article>
              );
            })}
          </EveryTitleStrip>
        </section>

        <ThisWeekSection
          locale={locale}
          board={thisWeek ?? emptyThisWeekBoard(thisWeekDivision ?? chosen.id, locale)}
          division={thisWeekDivision ?? chosen.id}
          home={home}
          pageDivision={chosen.id}
          theme={!global && modality ? modality : undefined}
          country={chosenCountry || undefined}
        />
      </div>
    </div>
  );
}
