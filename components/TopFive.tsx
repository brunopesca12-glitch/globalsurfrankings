"use client";

import { useState } from "react";
import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import type { FiveRow } from "@/lib/top-five";

export type { FiveRow };

export function FiveList({
  rows,
  title,
  division,
  slotOpen,
  beFirst,
  submitHref,
}: {
  rows: FiveRow[];
  title: string;
  division: string;
  slotOpen: string;
  beFirst: string;
  submitHref: string;
}) {
  return (
    <section className="border border-line bg-white">
      <header className="border-b border-line bg-foam px-4 py-3">
        <p className="text-xs uppercase tracking-[0.18em] text-gold">Top 5</p>
        <h3 className="font-serif text-2xl leading-tight">{title}</h3>
        <p className="text-sm text-ink/60">{division}</p>
      </header>
      <ol>
        {rows.map((row) =>
          row.name ? (
            <li key={row.place} className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-4 first:border-t-0">
              <span className="min-w-0">
                <span className="mr-3 font-serif text-xl text-ocean">#{row.place}</span>
                <BoardName name={row.name} slug={row.slug ?? ""} publicProfile={row.publicProfile} />
              </span>
              <span className="shrink-0 font-serif text-xl">{row.points}</span>
            </li>
          ) : row.place === 1 ? (
            <li key={row.place} className="border-t border-line first:border-t-0">
              <Link href={submitHref} className="flex min-h-12 w-full items-center px-4 text-ocean">
                #1 {slotOpen} {beFirst}
              </Link>
            </li>
          ) : (
            <li key={row.place} className="flex min-h-12 items-center border-t border-line px-4 text-ink/45 first:border-t-0">
              #{row.place} {slotOpen}
            </li>
          ),
        )}
      </ol>
    </section>
  );
}

export function ModalityTabs({
  boards,
  division,
  slotOpen,
  beFirst,
  submitHref,
}: {
  boards: { slug: string; name: string; rows: FiveRow[] }[];
  division: string;
  slotOpen: string;
  beFirst: string;
  submitHref: string;
}) {
  const live = boards.filter((item) => item.rows.some((row) => row.name));
  const [slug, setSlug] = useState(live[0]?.slug ?? "");
  const board = live.find((item) => item.slug === slug) ?? live[0];
  if (!board) return null;
  return (
    <div>
      {live.length > 1 ? (
        <div className="mb-3 flex gap-2 overflow-x-auto" role="tablist">
          {live.map((item) => {
            const on = item.slug === board.slug;
            return (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={on}
                className={`inline-flex min-h-11 shrink-0 items-center border px-3 text-sm ${on ? "border-ocean bg-ocean text-paper" : "border-line bg-white text-ink hover:border-ocean"}`}
                onClick={() => setSlug(item.slug)}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      ) : null}
      <FiveList
        rows={board.rows.filter((row) => row.name)}
        title={board.name}
        division={division}
        slotOpen={slotOpen}
        beFirst={beFirst}
        submitHref={submitHref}
      />
    </div>
  );
}
