"use client";

import { useState } from "react";
import Link from "next/link";
import { BoardName } from "@/components/BoardName";
import type { FiveRow } from "@/lib/top-five";

export type { FiveRow };

export function FiveList({
  rows,
  slotOpen,
  beFirst,
  submitHref,
}: {
  rows: FiveRow[];
  slotOpen: string;
  beFirst: string;
  submitHref: string;
}) {
  return (
    <ol className="divide-y divide-line border border-line bg-white">
      {rows.map((row) => (
        <li key={row.place} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
          <span className="min-w-0">
            <span className="mr-3 font-serif text-2xl">{row.place}</span>
            {row.name ? (
              <BoardName name={row.name} slug={row.slug ?? ""} publicProfile={row.publicProfile} />
            ) : row.place === 1 ? (
              <Link href={submitHref} className="text-ocean">
                #1 {slotOpen} {beFirst}
              </Link>
            ) : (
              <span className="text-ink/45">
                #{row.place} {slotOpen}
              </span>
            )}
          </span>
          {row.points ? <span className="shrink-0 font-serif text-xl">{row.points}</span> : null}
        </li>
      ))}
    </ol>
  );
}

export function ModalityTabs({
  boards,
  slotOpen,
  beFirst,
  submitHref,
  topFive,
}: {
  boards: { slug: string; name: string; rows: FiveRow[] }[];
  slotOpen: string;
  beFirst: string;
  submitHref: string;
  topFive: string;
}) {
  const [slug, setSlug] = useState(boards[0]?.slug ?? "");
  const board = boards.find((item) => item.slug === slug) ?? boards[0];
  if (!board) return null;
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-3" role="tablist">
        {boards.map((item) => (
          <button
            key={item.slug}
            type="button"
            role="tab"
            aria-selected={item.slug === board.slug}
            className={`min-h-11 shrink-0 border px-3 text-sm ${item.slug === board.slug ? "border-ocean bg-ocean text-paper" : "border-line bg-white"}`}
            onClick={() => setSlug(item.slug)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <p className="mb-2 text-xs uppercase tracking-[0.18em] text-ink/55">{topFive}</p>
      <FiveList rows={board.rows} slotOpen={slotOpen} beFirst={beFirst} submitHref={submitHref} />
    </div>
  );
}
