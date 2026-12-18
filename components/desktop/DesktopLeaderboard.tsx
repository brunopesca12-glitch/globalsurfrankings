import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import { FoundingPresenterStrip, PresentedBySuffix } from "@/components/desktop/FoundingPresenterMark";
import { SubrankingFinder } from "@/components/desktop/SubrankingFinder";
import type { RankingRow } from "@/lib/data";
import {
  CROWN_THEME,
  crownTable,
  isCrownTheme,
  LEADERBOARD_TITLE,
  modalityWeekTable,
  readModalityTheme,
  seasonBoardWeekCount,
  topFive,
  weekInProgress,
  type WeekPoint,
} from "@/lib/desktop-leaderboard";
import { formatPoints } from "@/lib/format";
import type { FoundingPresenter } from "@/lib/founding-presenter";
import { annualTitle, modalityButtonLabel, NOMENCLATURE } from "@/lib/nomenclature";
import { rankingDivisions, readRankingDivision } from "@/lib/ranking-divisions";
import { PRESEASON, SEASON_ONE } from "@/lib/seasons";
import { preseasonStagingLabel, showPreseasonRanking } from "@/lib/staging-ranking-view";
import { weekSchedule } from "@/lib/week-close-copy";
import type { Locale } from "@/lib/locale-path";

const tabOn = "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]";
const tabOff = "border-[#d9dde0] bg-white text-[#0b0d0e]";

function points(value: number): string {
  return value > 0 ? formatPoints(value) : "–";
}

export function DesktopLeaderboard({
  locale,
  editions,
  weekPoints,
  tags,
  division,
  theme,
  signedIn,
  presenter,
  now = new Date(),
}: {
  locale: Locale;
  editions: Map<string, Map<string, RankingRow>>;
  weekPoints: WeekPoint[];
  tags: { tag: string; participants: number }[];
  division?: string;
  theme?: string;
  signedIn: boolean;
  presenter: FoundingPresenter | null;
  now?: Date;
}) {
  const pt = locale === "pt";
  const chosen = readRankingDivision(division, locale);
  const divisions = rankingDivisions(locale);
  const modality = readModalityTheme(theme);
  const crown = isCrownTheme(theme) || !modality;
  const preseason = showPreseasonRanking();
  const startsOn = preseason ? PRESEASON.startsOn : SEASON_ONE.startsOn;
  const endsOn = preseason ? PRESEASON.endsOn : SEASON_ONE.endsOn;
  const weekCount = seasonBoardWeekCount(startsOn, endsOn);
  const currentWeek = weekInProgress(now, startsOn, endsOn);
  const rows = crown ? crownTable(editions, chosen.category, chosen.sex) : [];
  const weekRows = modality ? modalityWeekTable(editions, modality, chosen.category, chosen.sex, weekPoints, weekCount) : [];
  const title = crown ? LEADERBOARD_TITLE : annualTitle(modality!) || modality!;
  const home = pt ? "/pt" : "/";
  const league = pt ? "/pt/league" : "/league";
  const empty = pt ? "Ninguém pontuou ainda." : "No points yet.";

  function boardHref(nextTheme: string, nextDivision: string) {
    const params = new URLSearchParams();
    if (nextDivision !== "OPEN_M") params.set("division", nextDivision);
    if (nextTheme !== CROWN_THEME) params.set("theme", nextTheme);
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
        <p className="mt-3">
          <Link href={league} data-testid="what-is-gsr" className="text-[18px] font-semibold text-[#3f6b00]">
            {pt ? "O que é a GSR? →" : "What is GSR? →"}
          </Link>
        </p>

        <div className="mt-8 flex gap-2 overflow-x-auto" data-testid="leaderboard-tabs" role="tablist">
          <Link href={boardHref(CROWN_THEME, chosen.id)} role="tab" aria-selected={crown} className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-[16px] ${crown ? tabOn : tabOff}`}>
            {LEADERBOARD_TITLE}
          </Link>
          {NOMENCLATURE.map((item) => {
            const on = item.slug === modality;
            return (
              <Link
                key={item.slug}
                href={boardHref(item.slug, chosen.id)}
                role="tab"
                aria-selected={on}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-[16px] ${on ? tabOn : tabOff}`}
              >
                {modalityButtonLabel(item.slug)}
              </Link>
            );
          })}
        </div>

        <div data-testid="leaderboard-scope" className="mt-4 space-y-3">
          <div className="flex gap-2 overflow-x-auto" data-testid="leaderboard-divisions">
            {divisions.map((item) => {
              const on = item.id === chosen.id;
              return (
                <Link
                  key={item.id}
                  href={boardHref(crown ? CROWN_THEME : modality!, item.id)}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${on ? tabOn : tabOff}`}
                  aria-current={on ? "true" : undefined}
                >
                  {item.label}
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
          {crown ? (
            <table data-testid="crown-table" className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="h-[52px] border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.12em] text-[#59636a]">
                  <th className="pr-4 font-medium">{pt ? "Atleta" : "Athlete"}</th>
                  {NOMENCLATURE.map((item) => (
                    <th key={item.slug} className="px-2 text-right font-medium">
                      {modalityButtonLabel(item.slug)}
                    </th>
                  ))}
                  <th className="pl-3 text-right font-medium">{pt ? "Total" : "Total"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr className="h-[52px]">
                    <td colSpan={NOMENCLATURE.length + 2} className="text-[18px] text-[#59636a]">
                      {empty}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.athleteId} className="h-[52px] border-b border-[#d9dde0]" data-strongest={row.strongest ?? ""}>
                      <td className="pr-4 text-[19px]">
                        <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} />
                      </td>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.slug}
                          data-strongest={cell.strongest ? "true" : "false"}
                          className={`px-2 text-right text-[16px] ${cell.strongest ? "bg-[#c8ff3d] font-semibold text-[#0b0d0e]" : ""}`}
                        >
                          {points(cell.points)}
                        </td>
                      ))}
                      <td className="pl-3 text-right text-[22px]">{points(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table data-testid="modality-table" className="w-max min-w-full border-collapse text-left">
              <thead>
                <tr className="h-[52px] border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.08em] text-[#59636a]">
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
                    <td colSpan={weekCount + 2} className="text-[18px] text-[#59636a]">
                      {empty}
                    </td>
                  </tr>
                ) : (
                  weekRows.map((row) => (
                    <tr key={row.athleteId} className="h-[52px] border-b border-[#d9dde0]" data-top10={row.topTen ? "true" : "false"}>
                      <td className={`pr-4 text-[19px] ${row.topTen ? "font-bold" : ""}`}>
                        <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} />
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

        <section className="mt-16" data-testid="every-title">
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Cada título" : "Every title"}</h2>
          <div className="mt-5 flex gap-4 overflow-x-auto pb-2">
            {NOMENCLATURE.map((item) => {
              const five = topFive(editions, item.slug, chosen.category, chosen.sex);
              return (
                <article
                  key={item.slug}
                  data-testid={`title-card-${item.slug}`}
                  className="w-[280px] shrink-0 rounded-[14px] border border-[#d9dde0] bg-white p-4"
                >
                  <h3 className="font-serif text-[22px] leading-tight">{annualTitle(item.slug)}</h3>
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
                            {index + 1}. <BoardName name={athlete.displayName} slug={athlete.slug} publicProfile={athlete.publicProfile} />
                          </span>
                          <span>{formatPoints(athlete.points)}</span>
                        </li>
                      ))
                    )}
                  </ol>
                </article>
              );
            })}
          </div>
        </section>

        <SubrankingFinder locale={locale} tags={tags} signedIn={signedIn} />
      </div>
    </div>
  );
}
