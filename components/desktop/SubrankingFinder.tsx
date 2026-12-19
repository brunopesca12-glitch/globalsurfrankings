"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CreateSubranking } from "@/components/CreateSubranking";
import { normalizeHashtag } from "@/lib/leaderboard";
import type { Locale } from "@/lib/locale-path";
import { withoutReservedSubrankingCounts } from "@/lib/reserved-subranking-tags";

export function SubrankingFinder({
  locale,
  tags,
  signedIn,
}: {
  locale: Locale;
  tags: { tag: string; participants: number }[];
  signedIn: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const pt = locale === "pt";
  const needle = normalizeHashtag(query);
  const publicTags = useMemo(() => withoutReservedSubrankingCounts(tags), [tags]);
  const shown = useMemo(() => {
    const ranked = [...publicTags].sort((a, b) => b.participants - a.participants || a.tag.localeCompare(b.tag));
    if (!needle) return ranked.slice(0, 12);
    return ranked.filter((item) => normalizeHashtag(item.tag).includes(needle)).slice(0, 12);
  }, [needle, publicTags]);
  const base = "/hashboards";

  return (
    <section data-testid="leaderboard-subrankings" className="mt-14">
      <h2 className="font-serif text-[36px] leading-none">{pt ? "Sub-rankings" : "Sub-rankings"}</h2>
      <p className="mt-3 max-w-xl text-[18px] leading-snug text-[#59636a]">
        {pt ? "Ache um sub-ranking ou crie o seu." : "Find a sub-ranking, or create one."}
      </p>
      <form
        className="mt-4 flex max-w-xl flex-wrap gap-2"
        data-testid="subranking-search-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (shown[0]) window.location.assign(`${base}/${shown[0].tag}`);
        }}
      >
        <label className="sr-only" htmlFor="leaderboard-subranking-search">
          {pt ? "Achar ou criar" : "Find or create"}
        </label>
        <input
          id="leaderboard-subranking-search"
          data-testid="subranking-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={pt ? "Achar ou criar" : "Find or create"}
          className="min-h-11 w-full max-w-sm rounded-[14px] border border-[#d9dde0] bg-white px-3 text-[16px]"
        />
      </form>
      <ul className="mt-4 flex flex-wrap gap-2" data-testid="subranking-search-results">
        {shown.map((item) => (
          <li key={item.tag}>
            <a
              href={`${base}/${item.tag}`}
              className="inline-flex min-h-11 items-center rounded-[14px] border border-[#d9dde0] bg-white px-3 text-[16px]"
            >
              #{item.tag}
              <span className="ml-2 text-[13px] text-[#59636a]">{item.participants}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <CreateSubranking
          locale={locale}
          allTags={publicTags.map((item) => item.tag)}
          signedIn={signedIn}
          onDone={() => router.refresh()}
        />
      </div>
    </section>
  );
}
