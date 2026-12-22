"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSubRanking, joinCrew, loadHomeSubRankingPanel } from "@/app/actions/subranking-picks";
import { BoardName } from "@/components/BoardName";
import { countryName } from "@/lib/countries";
import { formatPoints } from "@/lib/format";
import type { Locale } from "@/lib/locale-path";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { rankingPagePath } from "@/lib/ranking-slug";
import type { SubRankingListItem, SubRankingPanel, SubRankingsHomeData } from "@/lib/subranking-board";
import {
  CREW_BG,
  CREW_COLOR,
  FEATURED_COUNTRIES,
  SPOT_BG,
  SPOT_COLOR,
  SUBRANKING_PANEL_ROWS,
} from "@/lib/subranking-kinds";

function Badge({ kind }: { kind: "SPOT" | "CREW" }) {
  const spot = kind === "SPOT";
  return (
    <span
      className="inline-block rounded-[5px] px-[7px] py-[3px] text-[11px] font-extrabold tracking-[0.12em]"
      style={{ background: spot ? SPOT_BG : CREW_BG, color: spot ? SPOT_COLOR : CREW_COLOR }}
    >
      {kind}
    </span>
  );
}

function ListItem({
  item,
  selected,
  yours,
  onSelect,
}: {
  item: SubRankingListItem;
  selected: boolean;
  yours: boolean;
  onSelect: () => void;
}) {
  const color = item.kind === "SPOT" ? SPOT_COLOR : CREW_COLOR;
  return (
    <button
      type="button"
      onClick={onSelect}
      data-testid={`subranking-item-${item.tag}`}
      className={`flex w-full items-center gap-3 border-t border-[#F0F2F3] px-[18px] py-[13px] text-left text-[15px] ${
        selected ? "bg-[#F3F5F6] shadow-[inset_4px_0_0_#0B0D0E]" : "bg-white"
      }`}
    >
      <span className="h-[10px] w-[10px] shrink-0 rounded-full" style={{ background: color }} />
      <span>#{item.tag}</span>
      {yours ? (
        <span className="ml-auto font-serif text-[20px]">{item.place ? `#${item.place}` : "–"}</span>
      ) : (
        <span className="ml-auto text-[13px] text-[#59636A]">{item.surfers} surfers</span>
      )}
    </button>
  );
}

export function SubrankingsSection({
  locale,
  data,
}: {
  locale: Locale;
  data: SubRankingsHomeData;
}) {
  const pt = locale === "pt";
  const router = useRouter();
  const startYours = data.signedIn;
  const [tab, setTab] = useState<"featured" | "yours">(startYours ? "yours" : "featured");
  const [selected, setSelected] = useState(data.defaultTag);
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState(data.viewerDivision);
  const [livePanel, setLivePanel] = useState<SubRankingPanel | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [createKind, setCreateKind] = useState<"SPOT" | "CREW" | null>(null);
  const [createName, setCreateName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const yours = tab === "yours";
  const panel: SubRankingPanel | null = livePanel ?? (selected ? (data.panels[selected] ?? null) : null);
  const divisions = rankingDivisions(locale);
  const needle = query.trim().toLowerCase().replace(/^#/, "");
  const searchHits = useMemo(() => {
    if (!needle) return [];
    const pool = [...data.searchItems, ...data.featuredSpots, ...data.featuredCrews, ...data.yoursSpots, ...data.yoursCrews];
    const seen = new Set<string>();
    return pool.filter((item) => {
      if (seen.has(item.tag) || !item.tag.includes(needle)) return false;
      seen.add(item.tag);
      return true;
    });
  }, [data, needle]);

  const shownRows = panel ? panel.rows.slice(0, SUBRANKING_PANEL_ROWS) : [];
  const viewerBelow = Boolean(panel?.viewerRow && panel.viewerRow.place > SUBRANKING_PANEL_ROWS);

  async function onJoin(tag: string) {
    setJoinBusy(true);
    try {
      await joinCrew(tag);
      router.refresh();
    } finally {
      setJoinBusy(false);
    }
  }

  async function onCreate() {
    if (!createKind) return;
    setCreateError(null);
    const result = await createSubRanking(createName, createKind);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    setCreateKind(null);
    setCreateName("");
    router.refresh();
  }

  return (
    <section className="mt-14" data-testid="leaderboard-subrankings">
      <div className="mb-[18px] mt-8 flex items-baseline justify-between">
        <div>
          <h2 className="font-serif text-[36px] leading-none md:text-[44px]">{pt ? "SUB-RANKINGS" : "SUB-RANKINGS"}</h2>
          <p className="mt-2 text-[16px] text-[#59636A]">
            <Badge kind="SPOT" /> {pt ? "ondas surfadas em um lugar" : "waves surfed at one place"}
            {"  ·  "}
            <Badge kind="CREW" /> {pt ? "um grupo de surfistas, ranqueado pelo Global Surfer of the Year" : "a group of surfers, ranked by Global Surfer of the Year"}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="hidden w-[330px] shrink-0 overflow-hidden rounded-[14px] border border-[#E3E6E8] bg-white md:block" data-testid="subranking-side">
          {data.signedIn ? (
            <div className="flex border-b border-[#F0F2F3]">
              <button
                type="button"
                className={`flex-1 py-3 text-center text-[14px] font-bold ${tab === "featured" ? "text-[#0B0D0E] shadow-[inset_0_-3px_0_#C8FF3D]" : "text-[#59636A]"}`}
                onClick={() => setTab("featured")}
              >
                Featured
              </button>
              <button
                type="button"
                className={`flex-1 py-3 text-center text-[14px] font-bold ${tab === "yours" ? "text-[#0B0D0E] shadow-[inset_0_-3px_0_#C8FF3D]" : "text-[#59636A]"}`}
                onClick={() => setTab("yours")}
              >
                Yours
              </button>
            </div>
          ) : (
            <div className="flex border-b border-[#F0F2F3]">
              <span className="flex-1 py-3 text-center text-[14px] font-bold text-[#0B0D0E] shadow-[inset_0_-3px_0_#C8FF3D]">Featured</span>
            </div>
          )}

          {yours && !data.hasMembership ? (
            <div className="px-[18px] py-4" data-testid="subranking-invite">
              <p className="text-[15px] font-semibold">{pt ? "Entre no Spot onde você surfa" : "Join the Spot where you surf"}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="flex-1 rounded-[10px] border-[1.5px] border-dashed px-3 py-2 text-[15px] font-bold" style={{ borderColor: SPOT_COLOR, color: SPOT_COLOR }} onClick={() => setCreateKind("SPOT")}>
                  + New Spot
                </button>
                <button type="button" className="flex-1 rounded-[10px] border-[1.5px] border-dashed px-3 py-2 text-[15px] font-bold" style={{ borderColor: CREW_COLOR, color: CREW_COLOR }} onClick={() => setCreateKind("CREW")}>
                  + New Crew
                </button>
              </div>
            </div>
          ) : null}

          {yours ? (
            <>
              <div className="px-[18px] pb-2 pt-[14px] text-[12px] font-bold uppercase tracking-[0.15em] text-[#59636A]">Spots</div>
              {data.yoursSpots.map((item) => (
                <ListItem key={item.tag} item={item} selected={selected === item.tag} yours onSelect={() => { setSelected(item.tag); setLivePanel(null); }} />
              ))}
              <div className="border-t border-[#F0F2F3] px-[18px] pb-2 pt-4 text-[12px] font-bold uppercase tracking-[0.15em] text-[#59636A]">Crews</div>
              {data.yoursCrews.map((item) => (
                <ListItem key={item.tag} item={item} selected={selected === item.tag} yours onSelect={() => { setSelected(item.tag); setLivePanel(null); }} />
              ))}
              {data.hasMembership ? (
                <div className="flex gap-2 border-t border-[#F0F2F3] px-[18px] py-[14px]">
                  <button type="button" className="flex-1 rounded-[10px] border-[1.5px] border-dashed px-3 py-2 text-center text-[15px] font-bold" style={{ borderColor: SPOT_COLOR, color: SPOT_COLOR }} onClick={() => setCreateKind("SPOT")}>
                    + New Spot
                  </button>
                  <button type="button" className="flex-1 rounded-[10px] border-[1.5px] border-dashed px-3 py-2 text-center text-[15px] font-bold" style={{ borderColor: CREW_COLOR, color: CREW_COLOR }} onClick={() => setCreateKind("CREW")}>
                    + New Crew
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="px-[18px] pb-2 pt-[14px] text-[12px] font-bold uppercase tracking-[0.15em] text-[#59636A]">Spots</div>
              {data.featuredSpots.map((item) => (
                <ListItem key={item.tag} item={item} selected={selected === item.tag} yours={false} onSelect={() => { setSelected(item.tag); setLivePanel(null); }} />
              ))}
              <div className="border-t border-[#F0F2F3] px-[18px] pb-2 pt-4 text-[12px] font-bold uppercase tracking-[0.15em] text-[#59636A]">Crews</div>
              {data.featuredCrews.map((item) => (
                <ListItem key={item.tag} item={item} selected={selected === item.tag} yours={false} onSelect={() => { setSelected(item.tag); setLivePanel(null); }} />
              ))}
              <div className="border-t border-[#F0F2F3] px-[18px] pb-2 pt-4 text-[12px] font-bold uppercase tracking-[0.15em] text-[#59636A]">Countries</div>
              <p className="px-[18px] pb-3 text-[14px] leading-[1.7] text-[#2F383E]">
                {FEATURED_COUNTRIES.map((country, index) => (
                  <span key={country.code}>
                    {index > 0 ? " · " : ""}
                    <Link href={rankingPagePath("global", locale, { country: country.code })} className="hover:underline">
                      {country.name}
                    </Link>
                  </span>
                ))}
                {" · "}
                <Link href={rankingPagePath("global", locale)} className="hover:underline">
                  All →
                </Link>
              </p>
              <div className="border-t border-[#F0F2F3] px-[18px] py-[14px]">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={pt ? "Achar um Spot ou um Crew" : "Find a Spot or a Crew"}
                  className="w-full rounded-[10px] border-[1.5px] border-[#CDD2D5] px-[14px] py-[10px] text-[15px] text-[#0B0D0E] placeholder:text-[#8A939A]"
                  data-testid="subranking-search"
                />
                {searchHits.map((item) => (
                  <button key={item.tag} type="button" className="mt-2 block text-[14px]" onClick={() => setSelected(item.tag)}>
                    #{item.tag}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="md:hidden">
          <label className="sr-only" htmlFor="subranking-mobile-select">
            Sub-ranking
          </label>
          <select
            id="subranking-mobile-select"
            data-testid="subranking-mobile-select"
            className="min-h-11 w-full rounded-[10px] border border-[#E3E6E8] bg-white px-3"
            value={selected ?? ""}
            onChange={(event) => setSelected(event.target.value)}
          >
            {(data.signedIn && data.hasMembership ? [...data.yoursSpots, ...data.yoursCrews] : [...data.featuredSpots, ...data.featuredCrews]).map((item) => (
              <option key={item.tag} value={item.tag}>
                {item.kind} #{item.tag}
              </option>
            ))}
          </select>
        </div>

        <div
          className="min-w-0 flex-1 overflow-hidden rounded-[14px] border border-[#E3E6E8] bg-white"
          style={{ borderTop: `4px solid ${panel?.kind === "CREW" ? CREW_COLOR : SPOT_COLOR}` }}
          data-testid="subranking-panel"
        >
          {panel ? (
            <>
              <div className="flex items-start justify-between px-5 pb-3 pt-[18px]">
                <div>
                  <Badge kind={panel.kind} />
                  <div className="mt-2 font-serif text-[32px] uppercase leading-none md:text-[40px]">#{panel.tag}</div>
                  <p className="mt-1 text-[14px] text-[#59636A]">{panel.explainer}</p>
                </div>
                {panel.member && panel.viewerPlace ? (
                  <div className="text-right">
                    <div className="font-serif text-[40px] leading-none md:text-[52px]">#{panel.viewerPlace}</div>
                    <div className="text-[14px] text-[#59636A]">
                      of {panel.surfers}
                      {panel.viewerMovement ? (
                        <span className={panel.viewerMovement > 0 ? "font-bold text-[#3D6B00]" : "font-bold text-[#A3401F]"}>
                          {" "}
                          {panel.viewerMovement > 0 ? "▲" : "▼"} {Math.abs(panel.viewerMovement)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
              {panel.kind === "CREW" && data.signedIn && !panel.member ? (
                <div className="px-5 pb-3">
                  <button
                    type="button"
                    data-testid="crew-join"
                    disabled={joinBusy}
                    onClick={() => void onJoin(panel.tag)}
                    className="inline-flex min-h-11 items-center rounded-[10px] px-4 text-[15px] font-bold text-white"
                    style={{ background: CREW_COLOR }}
                  >
                    {pt ? "Entrar" : "Join"}
                  </button>
                </div>
              ) : null}
              <div className="flex gap-2 px-5 pb-[14px]">
                <span className="rounded-[5px] bg-[#0B0D0E] px-[10px] py-[6px] text-[11px] font-extrabold tracking-[0.12em] text-white">
                  {divisions.find((item) => item.id === division)?.label ?? "Open men"}
                </span>
                <label className="sr-only" htmlFor="subranking-division">
                  Division
                </label>
                <select
                  id="subranking-division"
                  value={division}
                  onChange={(event) => {
                    const next = event.target.value;
                    setDivision(next);
                    if (!selected) return;
                    void loadHomeSubRankingPanel(selected, next).then((nextPanel) => {
                      if (nextPanel) setLivePanel(nextPanel);
                    });
                  }}
                  className="rounded-[5px] bg-[#F0F2F3] px-[10px] py-[6px] text-[13px] text-[#2F383E]"
                  aria-label="Division"
                >
                  {divisions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id === division ? "Division ▾" : item.label}
                    </option>
                  ))}
                </select>
              </div>
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border-b border-[#E3E6E8] px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">#</th>
                    <th className="border-b border-[#E3E6E8] px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">Surfer</th>
                    {panel.kind === "SPOT" || panel.kind === "CREW" ? (
                      <th className="border-b border-[#E3E6E8] px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">Country</th>
                    ) : null}
                    <th className="border-b border-[#E3E6E8] px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">
                      {panel.kind === "SPOT" ? "Best modality here" : "Best modality"}
                    </th>
                    {panel.kind === "SPOT" ? (
                      <th className="border-b border-[#E3E6E8] px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">Waves</th>
                    ) : null}
                    <th className="border-b border-[#E3E6E8] px-4 py-3 text-right text-[12px] font-semibold uppercase tracking-[0.14em] text-[#59636A]">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {shownRows.map((row) => (
                    <tr key={row.athleteId} className={row.me ? "bg-[#F3FFD6] font-bold" : ""}>
                      <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-[15px]">{row.place}</td>
                      <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-[15px]">
                        {row.me ? `You · ${row.name}` : <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} locale={locale} />}
                      </td>
                      <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-[15px]">{row.country ? countryName(row.country, locale) : "–"}</td>
                      <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-[15px]">{row.bestModality || "–"}</td>
                      {panel.kind === "SPOT" ? <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-[15px]">{row.waves}</td> : null}
                      <td className="h-[52px] border-b border-[#F0F2F3] px-4 text-right text-[15px] tabular-nums">{formatPoints(row.points)}</td>
                    </tr>
                  ))}
                  {viewerBelow && panel.viewerRow ? (
                    <>
                      <tr>
                        <td colSpan={panel.kind === "SPOT" ? 6 : 5} className="px-5">
                          <div className="border-t border-dashed border-[#E3E6E8]" />
                        </td>
                      </tr>
                      <tr className="bg-[#F3FFD6] font-bold">
                        <td className="h-[52px] px-4">{panel.viewerRow.place}</td>
                        <td className="h-[52px] px-4">You · {panel.viewerRow.name}</td>
                        <td className="h-[52px] px-4">{panel.viewerRow.country ? countryName(panel.viewerRow.country, locale) : "–"}</td>
                        <td className="h-[52px] px-4">{panel.viewerRow.bestModality || "–"}</td>
                        {panel.kind === "SPOT" ? <td className="h-[52px] px-4">{panel.viewerRow.waves}</td> : null}
                        <td className="h-[52px] px-4 text-right">{formatPoints(panel.viewerRow.points)}</td>
                      </tr>
                    </>
                  ) : null}
                </tbody>
              </table>
              <div className="border-t border-[#F0F2F3] px-5 py-3 text-[14px] font-semibold text-[#3D6B00]">
                <Link href={`/hashboards/${panel.tag}`}>See all {panel.surfers} →</Link>
              </div>
            </>
          ) : (
            <p className="px-5 py-8 text-[15px] text-[#59636A]">{pt ? "Nenhum sub-ranking nesta lista ainda." : "No sub-ranking in this list yet."}</p>
          )}
        </div>
      </div>

      {createKind ? (
        <div className="mt-4 max-w-md rounded-[14px] border border-[#E3E6E8] bg-white p-4" data-testid="subranking-create-dialog">
          <p className="font-semibold">{createKind === "SPOT" ? "+ New Spot" : "+ New Crew"}</p>
          <input
            value={createName}
            onChange={(event) => setCreateName(event.target.value)}
            placeholder="#name"
            className="mt-2 min-h-11 w-full rounded-[10px] border border-[#CDD2D5] px-3"
          />
          {createError ? <p className="mt-2 text-sm text-[#A3401F]">{createError}</p> : null}
          <div className="mt-3 flex gap-2">
            <button type="button" className="rounded-[10px] bg-[#C8FF3D] px-4 py-2 font-bold" onClick={() => void onCreate()}>
              Create
            </button>
            <button type="button" className="rounded-[10px] border px-4 py-2" onClick={() => setCreateKind(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
