"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { WaveClip } from "@/components/WaveClip";
import { formatPoints } from "@/lib/format";
import { rankingDivisions } from "@/lib/ranking-divisions";
import {
  athleteProfilePath,
  fieldPlaceLabel,
  weekLabel,
  wavePagePath,
  type ThisWeekBoard,
  type ThisWeekRow,
} from "@/lib/published-wave-view";
import type { Locale } from "@/lib/locale-path";

type OpenWave = ThisWeekRow & { modality: string; week: number; divisionLabel: string };

export function ThisWeekSection({
  locale,
  board,
  division,
  home,
  pageDivision,
  theme,
  country,
}: {
  locale: Locale;
  board: ThisWeekBoard;
  division: string;
  home: string;
  pageDivision: string;
  theme?: string;
  country?: string;
}) {
  const pt = locale === "pt";
  const divisions = rankingDivisions(locale);
  const chosen = divisions.find((item) => item.id === division) ?? divisions[0]!;
  const [open, setOpen] = useState<OpenWave | null>(null);
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const [mobile, setMobile] = useState(false);
  const hoverTimer = useRef<number | null>(null);

  useEffect(() => {
    const apply = () => setMobile(window.innerWidth < 768);
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function weekHref(next: { week?: number | null; division?: string }) {
    const params = new URLSearchParams();
    if (pageDivision !== "OPEN_M") params.set("division", pageDivision);
    if (theme) params.set("theme", theme);
    if (country) params.set("country", country);
    const nextDivision = next.division ?? division;
    if (nextDivision !== pageDivision) params.set("twDivision", nextDivision);
    if (next.week) params.set("twWeek", String(next.week));
    const query = params.toString();
    return query ? `${home}?${query}` : home;
  }

  const subtitle = useMemo(() => {
    if (board.empty || board.week == null) {
      return pt
        ? "Ainda não há semana publicada. Os resultados aparecem depois do ranking de segunda."
        : "No published week yet. Results appear after Monday's ranking.";
    }
    const action = mobile
      ? pt
        ? "Toque numa miniatura para ver ampliado."
        : "Tap a thumbnail to watch it enlarged."
      : pt
        ? "Passe o mouse ou clique numa miniatura para ver ampliado."
        : "Hover over or click a thumbnail to watch it enlarged.";
    return `${weekLabel(board.week, locale)} · ${chosen.label} · ${
      pt ? "ondas classificadas de cada modalidade" : "ranked waves of each modality"
    }. ${action}`;
  }, [board.empty, board.week, chosen.label, locale, mobile, pt]);

  function openWave(row: ThisWeekRow, modality: string, node: HTMLElement | null) {
    if (!row.publicVideo || !row.playbackSrc || board.week == null) return;
    const rect = node?.getBoundingClientRect();
    setAnchor(rect ? { top: rect.top, left: rect.left } : null);
    setOpen({ ...row, modality, week: board.week, divisionLabel: chosen.label });
  }

  return (
    <section data-testid="this-week" className="mt-14 border-t border-[#d9dde0] pt-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Esta semana" : "This week"}</h2>
          <p data-testid="this-week-sub" className="mt-1.5 text-[14px] text-[#59636a]">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-[34px] items-center gap-2 rounded-md border border-[#0b0d0e] bg-white px-2.5 text-[13px] font-semibold">
            <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#59636a]">{pt ? "Semana" : "Week"}</span>
            <select
              data-testid="this-week-week"
              className="bg-transparent outline-none"
              value={board.week ?? ""}
              disabled={board.weeks.length === 0}
              onChange={(event) => {
                window.location.assign(weekHref({ week: Number(event.target.value), division }));
              }}
            >
              {board.weeks.length === 0 ? <option value="">{pt ? "—" : "—"}</option> : null}
              {board.weeks.map((week) => (
                <option key={week} value={week}>
                  {weekLabel(week, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex h-[34px] items-center gap-2 rounded-md border border-[#0b0d0e] bg-white px-2.5 text-[13px] font-semibold">
            <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#59636a]">{pt ? "Divisão" : "Division"}</span>
            <select
              data-testid="this-week-division"
              className="bg-transparent outline-none"
              value={division}
              onChange={(event) => {
                window.location.assign(weekHref({ week: board.week, division: event.target.value }));
              }}
            >
              {divisions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <Link href={pt ? "/verdict" : "/verdict"} data-testid="this-week-full" className="ml-1 text-[14px] font-semibold text-[#3f6b00] underline">
            {pt ? "Resultados semanais completos →" : "Full weekly results →"}
          </Link>
        </div>
      </div>

      {board.empty ? (
        <p data-testid="this-week-empty" className="mt-4 rounded-[10px] border border-[#d9dde0] bg-white px-4 py-6 text-[16px] text-[#59636a]">
          {pt
            ? "Nenhuma semana publicada ainda. Esta faixa fica vazia até a primeira segunda de ranking."
            : "No published week yet. This strip stays empty until the first Monday ranking."}
        </p>
      ) : (
        <>
          <div
            data-testid="this-week-columns"
            className="mt-4 flex gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-7 md:overflow-visible"
          >
            {board.columns.map((column) => (
              <div
                key={column.slug}
                data-testid={`this-week-col-${column.slug}`}
                className="flex h-[196px] w-[166px] shrink-0 flex-col overflow-hidden rounded-[10px] border border-[#d9dde0] bg-white md:h-[196px] md:w-auto"
              >
                <div className="flex items-baseline justify-between gap-1.5 border-b border-[#d9dde0] bg-[#fafafa] px-2.5 py-2">
                  <b className="font-serif text-[17px] font-normal uppercase leading-none">{column.label}</b>
                  <span className="text-[11px] text-[#59636a]">{column.rows.length}</span>
                </div>
                <div data-testid={`this-week-scroll-${column.slug}`} className="min-h-0 flex-1 overflow-y-auto">
                  {column.rows.length === 0 ? (
                    <p className="px-2.5 py-3 text-[12px] text-[#59636a]">{pt ? "Sem ondas." : "No waves."}</p>
                  ) : (
                    column.rows.map((row) => (
                      <button
                        key={row.entryId}
                        type="button"
                        data-testid={`this-week-row-${row.entryId}`}
                        className="flex w-full items-center gap-1.5 border-b border-[#eef0f1] px-1.5 py-1.5 text-left last:border-b-0"
                        onMouseEnter={(event) => {
                          if (mobile) return;
                          const node = event.currentTarget;
                          hoverTimer.current = window.setTimeout(() => openWave(row, column.label, node), 120);
                        }}
                        onMouseLeave={() => {
                          if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
                        }}
                        onClick={(event) => openWave(row, column.label, event.currentTarget)}
                      >
                        <span className="relative h-[32px] w-[56px] shrink-0 overflow-hidden rounded-[5px] bg-[#0b0d0e]">
                          {row.thumbSrc ? (
                            <span data-testid="this-week-thumb" className="block h-full w-full">
                              <WaveClip
                                className="h-full w-full object-cover"
                                src={row.thumbSrc}
                                surfPoster={row.posterFrame}
                                manual
                                hold
                                playsInline
                                preload="metadata"
                              />
                            </span>
                          ) : (
                            <span className="block h-full w-full bg-[#d9dde0]" />
                          )}
                          <span className="absolute left-[3px] top-[3px] rounded-[3px] bg-[#c8ff3d] px-[3px] py-[2px] text-[10px] font-extrabold leading-none text-[#0b0d0e]">
                            #{row.weeklyPlace}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold leading-tight">{row.displayName}</span>
                          <span className="mt-0.5 block text-[11.5px] leading-tight text-[#59636a]">
                            <b className="font-semibold text-[#0b0d0e]">{formatPoints(row.points)}</b> pts
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
          <p data-testid="this-week-swipe" className="mt-1.5 text-[12px] text-[#59636a] md:hidden">
            {pt ? "← deslize para ver as outras modalidades →" : "← swipe to see the other modalities →"}
          </p>
        </>
      )}

      {open ? (
        <WavePreview
          locale={locale}
          wave={open}
          mobile={mobile}
          anchor={anchor}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </section>
  );
}

function WavePreview({
  locale,
  wave,
  mobile,
  anchor,
  onClose,
}: {
  locale: Locale;
  wave: OpenWave;
  mobile: boolean;
  anchor: { top: number; left: number } | null;
  onClose: () => void;
}) {
  const pt = locale === "pt";
  const place = fieldPlaceLabel(wave.weeklyPlace, wave.fieldSize, locale);
  const profileHref = wave.publicProfile ? athleteProfilePath(wave.slug, locale) : null;
  const card = (
    <div
      data-testid="this-week-player"
      className={`relative overflow-hidden rounded-[14px] border border-[#d9dde0] bg-white shadow-[0_22px_60px_rgba(0,0,0,.45)] ${
        mobile ? "w-[min(100%,420px)]" : "flex w-[min(800px,calc(100vw-32px))]"
      }`}
    >
      <div className={`relative bg-[#0b0d0e] ${mobile ? "aspect-video w-full" : "h-[270px] w-[480px] shrink-0"}`}>
        {wave.playbackSrc ? (
          <WaveClip
            className="h-full w-full object-contain"
            src={wave.playbackSrc}
            surfPoster={wave.posterFrame}
            controls
            manual
            playsInline
            preload="metadata"
          />
        ) : null}
        <button
          type="button"
          data-testid="this-week-player-close"
          aria-label={pt ? "Fechar" : "Close"}
          onClick={onClose}
          className="absolute right-2.5 top-2.5 z-10 h-[30px] w-[30px] rounded-full bg-[rgba(11,13,14,.7)] text-[18px] leading-[30px] text-white"
        >
          ×
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <p className="text-[22px] font-bold leading-tight">{wave.displayName}</p>
        <p className="mt-1 text-[14px] text-[#59636a]">
          {wave.modality} · {weekLabel(wave.week, locale)} · {wave.divisionLabel}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-[#59636a]">
          <span data-testid="this-week-player-place" className="rounded-md bg-[#c8ff3d] px-2 py-1 text-[14px] font-extrabold leading-none text-[#0b0d0e]">
            {place}
          </span>
          <span>
            <b className="text-[#0b0d0e]">{formatPoints(wave.points)}</b> {pt ? "pts nesta semana" : "pts this week"}
          </span>
        </p>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          {profileHref ? (
            <Link href={profileHref} data-testid="this-week-athlete" className="inline-flex h-[38px] items-center justify-center rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-3.5 text-[14px] font-semibold text-[#0b0d0e]">
              {pt ? "Perfil do atleta →" : "Athlete profile →"}
            </Link>
          ) : null}
          <Link href={wavePagePath(wave.entryId)} data-testid="this-week-wave-page" className="inline-flex h-[38px] items-center justify-center rounded-md border border-[#d9dde0] bg-white px-3.5 text-[14px] font-semibold">
            {pt ? "Página da onda →" : "Full wave page →"}
          </Link>
        </div>
      </div>
    </div>
  );

  if (mobile) {
    return (
      <div data-testid="this-week-modal" className="fixed inset-0 z-[120] flex items-center justify-center bg-[rgba(11,13,14,.74)] p-4" onClick={onClose}>
        <div onClick={(event) => event.stopPropagation()}>{card}</div>
      </div>
    );
  }

  const top = Math.max(16, (anchor?.top ?? 120) - 290);
  const left = Math.min(Math.max(16, (anchor?.left ?? 80) - 40), typeof window === "undefined" ? 16 : window.innerWidth - 816);
  return (
    <div className="fixed inset-0 z-[120]" onClick={onClose}>
      <div
        className="absolute"
        style={{ top, left }}
        onClick={(event) => event.stopPropagation()}
        onMouseLeave={onClose}
      >
        {card}
      </div>
    </div>
  );
}
