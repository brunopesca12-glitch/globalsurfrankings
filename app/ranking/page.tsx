import type { Metadata } from "next";
import Link from "next/link";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import { getSeasonRankings } from "@/lib/data";
import { BoardName } from "@/components/BoardName";
import { formatPoints, verificationLabel } from "@/lib/format";
import { MONEY_BLANK } from "@/lib/prize";
import { SEASON_POINTS_NOTE } from "@/lib/season-rank";

export const metadata: Metadata = { title: "Rankings" };

export default async function RankingPage() {
  const editions = await getSeasonRankings();

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Four world rankings per modality</p>
      <h1 className="mt-2 font-serif text-5xl">Season championship</h1>
      <p className="mt-4 max-w-2xl text-ink/80">
        Each modality is its own contest. A division ranking is the sum of an athlete&apos;s best ten weekly scores in
        that modality. A weekly score is that modality&apos;s points for the ISO week. The curve is 100 / 60 / 45 / 35 /
        28 / 22 percent of the base, and the winner&apos;s base is 100 × √(S/100). {SEASON_POINTS_NOTE} N is the number
        of athletes already placed in the division. Points stay provisional until the season closes. Season prize money
        and career earnings stay blank until a sponsor is affixed.
      </p>
      <div className="mt-10 space-y-14">
        {THEMES.map((theme) => (
          <section key={theme.slug}>
            <h2 className="font-serif text-4xl">
              <Link href={`/board/${theme.slug}`} className="hover:text-ocean">
                {theme.name}
              </Link>
            </h2>
            <div className="mt-6 space-y-8">
              {EDITIONS.map((edition) => {
                const rows = [...(editions.get(`${theme.slug}:${edition.category}:${edition.sex}`)?.values() ?? [])].sort(
                  (a, b) => b.points - a.points || a.displayName.localeCompare(b.displayName, "en"),
                );
                return (
                  <section key={edition.id} id={`${theme.slug}-${edition.id}`}>
                    <h3 className="font-serif text-2xl">{edition.label}</h3>
                    <p className="text-sm text-ink/60">N = {rows.length}</p>
                    {rows.length === 0 ? (
                      <p className="mt-3 text-sm text-ink/60">No judged results in this modality.</p>
                    ) : (
                      <ol className="mt-3 divide-y divide-line border border-line bg-white">
                        {rows.map((row, index) => (
                          <li key={row.athleteId} className="flex items-baseline justify-between gap-4 px-3 py-2 text-sm">
                            <span>
                              <span className="mr-3 font-serif text-xl">{index + 1}</span>
                              <BoardName name={row.displayName} slug={row.slug} publicProfile={row.publicProfile} />
                              <span className="ml-2 text-xs uppercase tracking-wider text-ink/50">
                                {row.publicProfile ? (
                                  <>
                                    {verificationLabel(row.verification)}
                                    {row.city ? ` · ${row.city}` : ""} ·{" "}
                                  </>
                                ) : (
                                  "Ranked privately · "
                                )}
                                {row.results} {row.results === 1 ? "result" : "results"}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block">{formatPoints(row.points)}</span>
                              <span className="block text-xs uppercase tracking-wider text-ink/45">
                                Prize {MONEY_BLANK} · Career {MONEY_BLANK}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
