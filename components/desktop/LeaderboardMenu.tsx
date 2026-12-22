"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type CountryChoice = { code: string; name: string; count: number };

export function LeaderboardMenu({
  locale,
  home,
  theme,
  sex,
  division,
  country,
  divisions,
  countries,
  topCountries,
  ocean,
  pool,
  globalLabel,
}: {
  locale: "en" | "pt";
  home: string;
  theme: string;
  sex: "M" | "W";
  division: string;
  country: string;
  divisions: { id: string; label: string }[];
  countries: CountryChoice[];
  topCountries: CountryChoice[];
  ocean: { slug: string; label: string }[];
  pool: { slug: string; label: string }[];
  globalLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = divisions.find((item) => item.id === division)?.label ?? "Open";
  const countryLabel = country ? countries.find((item) => item.code === country)?.name ?? country : locale === "pt" ? "Mundo" : "World";

  function go(next: { theme?: string; sex?: "M" | "W"; division?: string; country?: string }) {
    const params = new URLSearchParams();
    const nextTheme = next.theme ?? theme;
    const nextSex = next.sex ?? sex;
    const nextDivision = next.division ?? division;
    const nextCountry = next.country ?? country;
    const divisionId = nextDivision.includes("_") ? nextDivision : `${nextDivision}_${nextSex}`;
    if (divisionId !== "OPEN_M") params.set("division", divisionId);
    if (nextTheme && nextTheme !== "global") params.set("theme", nextTheme);
    if (nextCountry) params.set("country", nextCountry);
    const search = params.toString();
    router.replace(search ? `${home}?${search}` : home, { scroll: false });
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return countries;
    return countries.filter((item) => item.name.toLowerCase().includes(needle));
  }, [countries, query]);

  const pill = (on: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-[15px] ${
      on ? "border-[#0B0D0E] bg-[#C8FF3D] font-bold" : "border-[#E3E6E8] bg-white"
    }`;

  return (
    <div data-testid="leaderboard-menu">
      <div className="mt-8" data-testid="leaderboard-tabs">
        <button type="button" className={pill(theme === "global")} onClick={() => go({ theme: "global" })}>
          {globalLabel}
        </button>
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#59636A]">OCEAN</span>
          {ocean.map((item) => (
            <button key={item.slug} type="button" className={pill(theme === item.slug)} onClick={() => go({ theme: item.slug })}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#59636A]">POOL</span>
          {pool.map((item) => (
            <button key={item.slug} type="button" className={pill(theme === item.slug)} onClick={() => go({ theme: item.slug })}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3" data-testid="leaderboard-filters">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#59636A]">GENDER</p>
          <div className="mt-1 inline-flex overflow-hidden rounded-md border border-[#E3E6E8]">
            <button type="button" className={`min-h-11 px-4 ${sex === "M" ? "bg-[#0B0D0E] text-white" : "bg-white"}`} onClick={() => go({ sex: "M", division: division.replace(/_[MW]$/, "") })}>
              Men
            </button>
            <button type="button" className={`min-h-11 px-4 ${sex === "W" ? "bg-[#0B0D0E] text-white" : "bg-white"}`} onClick={() => go({ sex: "W", division: division.replace(/_[MW]$/, "") })}>
              Women
            </button>
          </div>
        </div>
        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#59636A]">DIVISION</span>
          <select
            className="mt-1 min-h-11 w-full rounded-md border border-[#E3E6E8] bg-white px-3"
            value={division.replace(/_[MW]$/, "")}
            onChange={(event) => go({ division: event.target.value })}
          >
            {divisions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <span className="sr-only">{selected}</span>
        </label>
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#59636A]">COUNTRY</p>
          <button type="button" className="mt-1 flex min-h-11 w-full items-center justify-between rounded-md border border-[#E3E6E8] bg-white px-3" onClick={() => setOpen((value) => !value)}>
            {countryLabel}
            <span aria-hidden>▾</span>
          </button>
          {open ? (
            <div className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-md border border-[#E3E6E8] bg-white shadow-lg">
              <input
                className="m-2 w-[calc(100%-1rem)] rounded-md border border-[#E3E6E8] px-3 py-2"
                placeholder="Search country"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="button" className={`block w-full px-3 py-2 text-left ${!country ? "bg-[#C8FF3D]" : ""}`} onClick={() => { go({ country: "" }); setOpen(false); }}>
                World
              </button>
              {!query ? (
                <>
                  <p className="px-3 pt-2 text-[11px] font-semibold uppercase text-[#59636A]">MOST SURFERS</p>
                  {topCountries.map((item) => (
                    <button key={item.code} type="button" className="flex w-full justify-between px-3 py-2 text-left" onClick={() => { go({ country: item.code }); setOpen(false); }}>
                      <span>{item.name}</span>
                      <span className="text-[#59636A]">{item.count}</span>
                    </button>
                  ))}
                  <p className="px-3 pt-2 text-[11px] font-semibold uppercase text-[#59636A]">ALL COUNTRIES A–Z</p>
                </>
              ) : null}
              {filtered.map((item) => (
                <button key={item.code} type="button" className="block w-full px-3 py-2 text-left" onClick={() => { go({ country: item.code }); setOpen(false); }}>
                  {item.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
