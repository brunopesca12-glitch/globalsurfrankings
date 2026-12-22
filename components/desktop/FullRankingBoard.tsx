"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import { countryName } from "@/lib/countries";
import {
  filterRankingSearch,
  FULL_RANKING_PAGE_SIZE,
  shownCountForPlace,
  visibleRankingCount,
  type FullRankingRow,
} from "@/lib/full-ranking";
import { formatPoints } from "@/lib/format";
import type { Locale } from "@/lib/locale-path";
import { modalityButtonLabel } from "@/lib/nomenclature";
import { rankingCopy, rankingPagePath } from "@/lib/ranking-slug";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { fieldPlaceLabel, weekLabel, wavePagePath } from "@/lib/published-wave-view";

const tabOn = "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]";
const tabOff = "border-[#e3e6e8] bg-[#f3f5f6] text-[#0b0d0e]";

function points(value: number): string {
  return value > 0 ? formatPoints(value) : "–";
}

export function FullRankingBoard({
  locale,
  slug,
  title,
  family,
  rows,
  division,
  country,
  countries,
  viewerAthleteId,
  oneLiner,
  weightLabel,
}: {
  locale: Locale;
  slug: string;
  title: string;
  family: "global" | "title" | "sub";
  rows: FullRankingRow[];
  division: string;
  country: string;
  countries: string[];
  viewerAthleteId: string | null;
  oneLiner?: string;
  weightLabel?: string;
}) {
  const copy = rankingCopy(locale);
  const divisions = rankingDivisions(locale);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(FULL_RANKING_PAGE_SIZE);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const filtered = useMemo(() => filterRankingSearch(rows, query), [rows, query]);
  const visibleCount = visibleRankingCount(filtered.length, shown);
  const visible = filtered.slice(0, visibleCount);
  const mine = viewerAthleteId ? rows.find((row) => row.athleteId === viewerAthleteId) ?? null : null;
  const home = locale === "pt" ? "/pt" : "/";

  function filterHref(nextDivision: string, nextCountry: string) {
    return rankingPagePath(slug, locale, {
      division: nextDivision,
      country: nextCountry || undefined,
    });
  }

  function jumpToMe() {
    if (!mine) return;
    setQuery("");
    setShown((current) => Math.max(current, shownCountForPlace(mine.place)));
    setHighlightId(mine.athleteId);
    requestAnimationFrame(() => {
      const node = document.getElementById(`ranking-row-${mine.athleteId}`);
      node?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <div data-testid="full-ranking" className="mx-auto max-w-[1440px] px-5 py-8 md:px-20 md:py-10">
      <p className="text-[15px]">
        <Link href={home} className="font-semibold text-[#3f6b00]">
          {copy.backHome}
        </Link>
      </p>
      <h1 data-testid="full-ranking-title" className="mt-3 font-serif text-[40px] leading-none md:text-[64px]">
        {title}
      </h1>
      {oneLiner ? (
        <p className="mt-3 max-w-3xl text-[16px] text-[#59636a]" data-testid="ranking-modality-oneliner">
          {oneLiner}
          {weightLabel ? <span className="font-semibold text-[#0b0d0e]"> Weight in Global Surfer of the Year: {weightLabel}.</span> : null}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="full-ranking-search">
          {copy.searchLabel}
        </label>
        <input
          id="full-ranking-search"
          data-testid="full-ranking-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setShown(FULL_RANKING_PAGE_SIZE);
          }}
          placeholder={copy.search}
          className="min-h-11 w-full max-w-sm rounded-md border border-[#d9dde0] bg-white px-3 text-[16px]"
        />
        {mine ? (
          <button
            type="button"
            data-testid="full-ranking-my-position"
            onClick={jumpToMe}
            className="inline-flex min-h-11 items-center rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-4 text-[16px] font-semibold text-[#0b0d0e]"
          >
            {copy.myPosition}
          </button>
        ) : null}
      </div>

      <div className="mt-5 space-y-3" data-testid="full-ranking-filters">
        <div className="flex gap-2 overflow-x-auto" data-testid="full-ranking-divisions" aria-label={copy.division}>
          {divisions.map((item) => {
            const on = item.id === division;
            return (
              <Link
                key={item.id}
                href={filterHref(item.id, country)}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${on ? tabOn : tabOff}`}
                aria-current={on ? "true" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="flex gap-2 overflow-x-auto" data-testid="full-ranking-countries" aria-label={copy.country}>
          <Link
            href={filterHref(division, "")}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${!country ? tabOn : tabOff}`}
            aria-current={!country ? "true" : undefined}
          >
            {copy.world}
          </Link>
          {countries.map((code) => {
            const on = code === country;
            return (
              <Link
                key={code}
                href={filterHref(division, code)}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-[15px] ${on ? tabOn : tabOff}`}
                aria-current={on ? "true" : undefined}
              >
                {countryName(code, locale)}
              </Link>
            );
          })}
        </div>
      </div>

      <div ref={tableRef} className="mt-6 overflow-x-auto">
        <table data-testid="full-ranking-table" className={`w-full border-collapse text-left ${family === "global" ? "min-w-[520px]" : "min-w-[520px]"}`}>
          <thead>
            <tr className="h-[52px] border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.12em] text-[#59636a]">
              <th className="w-16 pr-3 font-medium">{copy.place}</th>
              <th className="pr-4 font-medium">{copy.athlete}</th>
              <th className="w-28 pl-3 text-right font-medium">{copy.total}</th>
              <th className="pl-3 font-medium">{copy.watchWave}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr className="h-[52px]">
                <td colSpan={4} className="text-[18px] text-[#59636a]">
                  {rows.length === 0 ? copy.empty : copy.noMatch}
                </td>
              </tr>
            ) : (
              visible.map((row) => {
                const highlighted = highlightId === row.athleteId;
                return (
                  <tr
                    key={row.athleteId}
                    id={`ranking-row-${row.athleteId}`}
                    data-testid={`ranking-row-${row.slug}`}
                    data-place={row.place}
                    data-highlight={highlighted ? "true" : "false"}
                    className={`h-[52px] border-b border-[#d9dde0] ${highlighted ? "bg-[#c8ff3d]" : ""}`}
                  >
                    <td className="pr-3 text-[16px] text-[#59636a]">{row.place}</td>
                    <td className="pr-4 text-[19px]">
                      <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} locale={locale} />
                    </td>
                    <td
                      className="pl-3 text-right text-[22px]"
                      title={
                        family === "global" && row.cells
                          ? row.cells
                              .filter((cell) => cell.points > 0)
                              .map((cell) => `${modalityButtonLabel(cell.slug)} ${cell.points} ×${"weight" in cell ? cell.weight : 1} = ${"weighted" in cell ? cell.weighted : cell.points}`)
                              .join(" · ")
                          : undefined
                      }
                    >
                      {points(row.points)}
                    </td>
                    <td className="pl-3 text-[14px]">
                      {row.bestWave ? (
                        <span data-testid={`ranking-watch-${row.slug}`}>
                          <Link href={wavePagePath(row.bestWave.entryId)} className="font-semibold text-[#3f6b00] underline">
                            {copy.watchWave}
                          </Link>
                          <span className="mt-0.5 block text-[12px] text-[#59636a]" data-testid={`ranking-wave-meta-${row.slug}`}>
                            {weekLabel(row.bestWave.week, locale)} · {fieldPlaceLabel(row.bestWave.weeklyPlace, row.bestWave.fieldSize, locale)} ·{" "}
                            {formatPoints(row.bestWave.points)} pts
                          </span>
                        </span>
                      ) : (
                        <span className="text-[#59636a]">–</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {visibleCount < filtered.length ? (
        <p className="mt-5">
          <button
            type="button"
            data-testid="full-ranking-show-more"
            onClick={() => setShown((current) => current + FULL_RANKING_PAGE_SIZE)}
            className="inline-flex min-h-11 items-center rounded-md border border-[#0b0d0e] bg-white px-4 text-[16px] font-semibold text-[#0b0d0e]"
          >
            {copy.showMore}
          </button>
        </p>
      ) : null}
    </div>
  );
}
