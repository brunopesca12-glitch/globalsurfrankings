"use client";

import Image from "next/image";
import { useState } from "react";
import { BoardName } from "@/components/BoardName";
import { Icon } from "@/components/icons";
import { ExampleNote, EXAMPLE_STILLS } from "@/components/light-ui";
import { LocaleHref } from "@/components/LocaleSwitch";
import type { FiveRow } from "@/lib/top-five";
import type { Locale } from "@/lib/locale-path";

export function HomeRanking({
  locale,
  boards,
  division,
  seeHref,
  seeLabel,
  surferLabel,
}: {
  locale: Locale;
  boards: { slug: string; name: string; rows: FiveRow[] }[];
  division: string;
  seeHref: string;
  seeLabel: string;
  surferLabel: string;
}) {
  const [slug, setSlug] = useState(boards[0]?.slug ?? "");
  const board = boards.find((item) => item.slug === slug) ?? boards[0];
  if (!board) return null;
  const real = board.rows.filter((row) => row.name);
  const example = real.length === 0;

  return (
    <div className="rounded-[14px] border border-[#d9dde0] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-[32px] leading-none">{locale === "en" ? "Global Ranking" : "Rankings"}</h2>
        <Icon name="trophy" className="h-[22px] w-[22px]" />
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto" role="tablist">
        {boards.map((item) => {
          const on = item.slug === board.slug;
          return (
            <button
              key={item.slug}
              type="button"
              role="tab"
              aria-selected={on}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-3.5 text-[13px] ${on ? "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]" : "border-[#d9dde0] bg-white text-[#59636a]"}`}
              onClick={() => setSlug(item.slug)}
            >
              {item.name}
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-[13px] text-[#59636a]" data-testid="home-ranking-board">
        {board.slug === "world" ? (locale === "pt" ? "Global Surfer of the Year · " : "Global Surfer of the Year · ") : ""}
        {division}
      </p>
      <ol className="mt-3 space-y-2">
        {example
          ? EXAMPLE_STILLS.slice(0, 5).map((src, index) => (
              <li key={src} className="flex items-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-2.5">
                <span className="w-6 text-center font-serif text-[22px] text-[#59636a]">{index + 1}</span>
                <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md">
                  <Image src={src} alt="" fill className="object-cover" sizes="96px" />
                </span>
                <span className="min-w-0 flex-1 font-serif text-[20px] leading-tight">{surferLabel}</span>
                <span className="text-right">
                  <span className="block font-serif text-[20px] leading-none">—</span>
                  <span className="text-[10px] uppercase tracking-wider text-[#59636a]">pts</span>
                </span>
              </li>
            ))
          : real.map((row) => (
              <li key={row.place} className="flex min-h-11 items-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-2.5">
                <span className="w-6 text-center font-serif text-[22px] text-[#59636a]">{row.place}</span>
                <span className="aspect-video w-24 shrink-0 rounded-md bg-[#d9dde0]" />
                <span className="min-w-0 flex-1 font-serif text-[20px] leading-tight">
                  <BoardName name={row.name ?? ""} slug={row.slug ?? ""} publicProfile={row.publicProfile} />
                </span>
                <span className="text-right">
                  <span className="block font-serif text-[20px] leading-none">{row.points}</span>
                  <span className="text-[10px] uppercase tracking-wider text-[#59636a]">pts</span>
                </span>
              </li>
            ))}
      </ol>
      {example ? (
        <div className="mt-4">
          <ExampleNote locale={locale} />
        </div>
      ) : null}
      <LocaleHref href={`${seeHref}?theme=${board.slug}`} className="mt-4 flex min-h-11 items-center justify-center gap-1.5 text-[15px] font-semibold text-[#3f6b00]">
        {seeLabel}
        <Icon name="arrow" className="h-[17px] w-[17px]" />
      </LocaleHref>
    </div>
  );
}
