"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CreateSubranking } from "@/components/CreateSubranking";
import { RankingColumn } from "@/components/RankingColumn";
import { mergeVisitorSubRankingPicks, saveSubRankingPicks } from "@/app/actions/subranking-picks";
import {
  SUBRANKING_PICKS_STORAGE_KEY,
  cleanPicks,
  foldSubRankingName,
  parseStoredPicks,
  showPopularSubRankings,
  suggestSubRankings,
} from "@/lib/subranking-picks";
import type { SubRankingColumn } from "@/lib/subranking-columns";
import { withoutReservedSubrankingCounts, withoutReservedSubrankingTags } from "@/lib/reserved-subranking-tags";

type Locale = "en" | "pt";

/** RASCUNHO: new copy for the Subrankings action page (Kai 09/12 13:15), until Bruno approves it. */
function text(locale: Locale) {
  const pt = locale === "pt";
  return {
    label: pt ? "Digite o nome de um sub-ranking" : "Type the name of a sub-ranking",
    placeholder: pt ? "#nome do sub-ranking" : "#sub-ranking name",
    empty: pt
      ? "Digite o nome de um sub-ranking, escolha uma sugestão e monte a sua página com quantos quiser, lado a lado."
      : "Type a sub-ranking name, pick a suggestion, and build your page with as many as you like, side by side.",
    noSuggestion: pt ? "Nenhum sub-ranking com esse nome." : "No sub-ranking with that name.",
    remove: (tag: string) => (pt ? `Remover #${tag}` : `Remove #${tag}`),
    see: pt ? "Ver sub-ranking completo" : "See full sub-ranking",
    nobody: (tag: string) => (pt ? `Ninguém colocado em #${tag} ainda.` : `Nobody placed on #${tag} yet.`),
    suggestions: pt ? "Sugestões de sub-rankings" : "Sub-ranking suggestions",
    saveFailed: pt ? "Não deu para salvar na sua conta agora." : "Could not save to your account right now.",
    popularHeading: pt ? "Mais populares" : "Most popular",
    participants: (count: number) =>
      pt ? `${count} ${count === 1 ? "participante" : "participantes"}` : `${count} ${count === 1 ? "participant" : "participants"}`,
    addPopular: (tag: string) => (pt ? `Adicionar #${tag}` : `Add #${tag}`),
  };
}

function readLocal(): string[] {
  try {
    return parseStoredPicks(window.localStorage.getItem(SUBRANKING_PICKS_STORAGE_KEY));
  } catch {
    return [];
  }
}

function writeLocal(picks: string[]) {
  try {
    window.localStorage.setItem(SUBRANKING_PICKS_STORAGE_KEY, JSON.stringify(picks));
  } catch {
    /* storage blocked: the page still works for this visit */
  }
}

function clearLocal() {
  try {
    window.localStorage.removeItem(SUBRANKING_PICKS_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function SubrankingsBuilder({
  locale,
  allTags,
  columns,
  signedIn,
  accountPicks,
  ownTags = [],
  popular = [],
}: {
  locale: Locale;
  allTags: string[];
  columns: Record<string, SubRankingColumn>;
  signedIn: boolean;
  accountPicks: string[];
  /** Tags on the viewer's own profile (the sub-rankings they take part in). */
  ownTags?: string[];
  /** Most carried sub-rankings with their participant counts. */
  popular?: { tag: string; participants: number }[];
}) {
  const t = text(locale);
  const router = useRouter();
  const listId = useId();
  const publicTags = withoutReservedSubrankingTags(allTags);
  const publicPopular = withoutReservedSubrankingCounts(popular);
  const publicOwnTags = withoutReservedSubrankingTags(ownTags);
  const [picks, setPicks] = useState<string[]>(() => (signedIn ? cleanPicks(publicTags, accountPicks) : []));
  const [ready, setReady] = useState(signedIn);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const picksRef = useRef(picks);
  picksRef.current = picks;

  // Load: visitor from localStorage; signed-in merges the visitor list into the account, then clears it.
  useEffect(() => {
    let cancelled = false;
    const local = readLocal();
    if (!signedIn) {
      setPicks(cleanPicks(publicTags, local));
      setReady(true);
      return;
    }
    if (local.length === 0) {
      setReady(true);
      return;
    }
    mergeVisitorSubRankingPicks(local)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setPicks(result.picks);
          clearLocal();
        }
        setReady(true);
      })
      .catch(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const suggestions = useMemo(() => suggestSubRankings(publicTags, query, picks), [publicTags, query, picks]);

  function commit(next: string[]) {
    setPicks(next);
    if (!signedIn) {
      writeLocal(next);
      return;
    }
    saveSubRankingPicks(next)
      .then((result) => setSaveFailed(!result.ok))
      .catch(() => setSaveFailed(true));
  }

  function add(tag: string) {
    const key = foldSubRankingName(tag);
    if (picksRef.current.some((item) => foldSubRankingName(item) === key)) return;
    commit([...picksRef.current, tag]); // each new column on the right
    setQuery("");
    setActive(0);
    setOpen(false);
  }

  function remove(tag: string) {
    commit(picksRef.current.filter((item) => item !== tag));
  }

  // Horizontal strip: shift + wheel and click-and-drag.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.shiftKey) return;
      if (el.scrollWidth <= el.clientWidth) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [picks.length]);

  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const shown = picks.filter((tag) => columns[tag]);

  return (
    <div className="space-y-5">
      <div className="relative max-w-md">
        <label htmlFor={`${listId}-input`} className="sr-only">
          {t.label}
        </label>
        <input
          id={`${listId}-input`}
          data-testid="subranking-search"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          placeholder={t.placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.min(index + 1, Math.max(suggestions.length - 1, 0)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter") {
              const choice = suggestions[active] ?? suggestions[0];
              if (choice) {
                event.preventDefault();
                add(choice);
              }
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className="min-h-11 w-full rounded-md border border-[#d9dde0] bg-white px-3 text-sm"
        />
        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={t.suggestions}
            data-testid="subranking-suggestions"
            className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-[#d9dde0] bg-white shadow-md"
          >
            {suggestions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-[#59636a]" data-testid="subranking-no-suggestion">
                {t.noSuggestion}
              </li>
            ) : (
              suggestions.map((tag, index) => (
                <li key={tag} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    data-testid={`subranking-suggestion-${tag}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => add(tag)}
                    className={`block min-h-11 w-full px-3 text-left text-sm ${index === active ? "bg-[#f3fbe2]" : ""}`}
                  >
                    #{tag}
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      {saveFailed ? <p className="text-sm text-[#9a3412]">{t.saveFailed}</p> : null}

      <CreateSubranking
        locale={locale}
        allTags={publicTags}
        signedIn={signedIn}
        onDone={(result) => {
          setPicks(result.picks);
          router.refresh(); // the new column and the tag lists come from the server
        }}
      />

      {ready && shown.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-[#59636a]" data-testid="subranking-empty">
          <span>{t.empty}</span>
        </p>
      ) : null}

      {ready && publicPopular.length > 0 && showPopularSubRankings(publicOwnTags, shown) ? (
        <section data-testid="subranking-popular" aria-label={t.popularHeading}>
          <h2 className="font-serif text-2xl">{t.popularHeading}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {publicPopular.map((item, index) => (
              <li key={item.tag} className="gsr-col-in" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
                <button
                  type="button"
                  data-testid={`subranking-popular-add-${item.tag}`}
                  aria-label={t.addPopular(item.tag)}
                  onClick={() => add(item.tag)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#d9dde0] bg-white px-3.5 text-[14px] hover:border-[#0b0d0e]"
                >
                  <span className="font-semibold">#{item.tag}</span>
                  <span className="text-[12px] text-[#59636a]" data-testid="subranking-popular-count">
                    {t.participants(item.participants)}
                  </span>
                  <span aria-hidden className="text-[#3f6b00]">+</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {shown.length > 0 ? (
        <div
          ref={strip}
          data-testid="subranking-strip"
          className="flex cursor-grab gap-4 overflow-x-auto overflow-y-hidden pb-3 active:cursor-grabbing"
          style={{ touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch" }}
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse" || event.button !== 0) return;
            const target = event.target as HTMLElement;
            if (target.closest("a, button, input, select, textarea")) return;
            const el = strip.current;
            if (!el) return;
            drag.current = { id: event.pointerId, x: event.clientX, left: el.scrollLeft, moved: false };
          }}
          onPointerMove={(event) => {
            const state = drag.current;
            const el = strip.current;
            if (!state || !el || state.id !== event.pointerId) return;
            const dx = event.clientX - state.x;
            if (!state.moved && Math.abs(dx) > 4) {
              state.moved = true;
              el.setPointerCapture(event.pointerId);
            }
            if (state.moved) el.scrollLeft = state.left - dx;
          }}
          onPointerUp={(event) => {
            const state = drag.current;
            if (!state || state.id !== event.pointerId) return;
            if (state.moved) suppressClick.current = true;
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onClickCapture={(event) => {
            if (suppressClick.current) {
              suppressClick.current = false;
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onDragStart={(event) => event.preventDefault()}
        >
          {shown.map((tag) => {
            const column = columns[tag]!;
            return (
              <div
                key={tag}
                data-testid={`subranking-pick-${tag}`}
                className="gsr-col-in relative w-[82vw] max-w-[340px] shrink-0 sm:w-[320px]"
              >
                <button
                  type="button"
                  data-testid={`subranking-remove-${tag}`}
                  aria-label={t.remove(tag)}
                  onClick={() => remove(tag)}
                  className="absolute right-2 top-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#d9dde0] bg-white text-[20px] leading-none text-[#0b0d0e] hover:border-[#0b0d0e]"
                >
                  ×
                </button>
                <RankingColumn
                  testId={`subranking-column-${tag}`}
                  title={`#${tag}`}
                  subtitle={column.subtitle}
                  rows={column.rows}
                  mine={column.mine}
                  seeHref={column.seeHref}
                  seeLabel={t.see}
                  emptyLabel={t.nobody(tag)}
                />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
