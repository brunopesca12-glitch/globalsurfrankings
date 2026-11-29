import Link from "next/link";
import { GuestEye } from "@/components/DuelStage";
import { THEMES } from "@/lib/catalogue";
import { SEASON_ONE } from "@/lib/seasons";
import { EDITIONS } from "@/lib/constitution";
import { getHomeRankings, type RankingRow } from "@/lib/data";
import { BoardName } from "@/components/BoardName";
import { formatDate, formatPoints } from "@/lib/format";
import { GUEST_DUELS } from "@/lib/calibration";
import { loadGuestDuels } from "@/lib/feed";
import { circuitClock } from "@/lib/season-clock";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const board = await loadBoard();
  const clock = circuitClock(new Date());
  const guest = session?.user ? null : await loadGuestDuels(GUEST_DUELS).catch(() => []);

  return (
    <div>
      <section className="border-b border-line bg-paper">
        <div className="mx-auto max-w-6xl px-5 py-8">
          <p className="text-xs uppercase tracking-[0.22em] text-gold">{WHAT_IS_GSR.kicker}</p>
          <h2 className="mt-2 font-serif text-4xl">{WHAT_IS_GSR.title}</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-ink/80">{WHAT_IS_GSR.body}</p>
        </div>
      </section>
      {guest ? <GuestEye duels={guest} /> : null}
      <div className="mx-auto max-w-6xl px-5 py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-gold">
            Season One · {formatDate(SEASON_ONE.startsOn)} – {formatDate(SEASON_ONE.endsOn)}
          </p>
          <h1 className="mt-3 font-serif text-5xl leading-none md:text-7xl">World rankings</h1>
        </div>
        <div className="max-w-xs text-sm leading-relaxed text-ink/70">
          <p>
            {clock.headline}. {clock.detail}{" "}
            {board ? `${board.wavesThisWeek} ${board.wavesThisWeek === 1 ? "wave" : "waves"} in the calendar week.` : ""}
          </p>
          <p className="mt-2">
            <Link href="/about" className="text-ocean">
              How the circuit works
            </Link>
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {THEMES.map((theme) => (
          <section key={theme.slug} className="border border-line bg-white">
            <h2 className="border-b border-line px-3 py-2 font-serif text-xl">
              <Link href={`/board/${theme.slug}`} className="hover:text-ocean">
                {theme.name}
              </Link>
            </h2>
            <ul>
              {EDITIONS.map((edition) => {
                const leader = topRows(board?.editions.get(`${theme.slug}:${edition.category}:${edition.sex}`), 1)[0];
                return (
                  <li key={edition.id} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <Link href={`/ranking#${theme.slug}-${edition.id}`} className="text-ink/60 hover:text-ocean">
                        {edition.label}
                      </Link>
                      {leader ? (
                        <>
                          {" · "}
                          <BoardName
                            name={leader.displayName}
                            slug={leader.slug}
                            publicProfile={leader.publicProfile}
                          />
                        </>
                      ) : (
                        <span className="text-ink/45"> · No place yet</span>
                      )}
                    </span>
                    <span className="shrink-0 text-ink/70">{leader ? formatPoints(leader.points) : ""}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-4xl">Seven modalities</h2>
          <Link href="/ranking" className="text-sm text-ocean">
            Season points
          </Link>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/75">The ranking is season points.</p>
        <div className="mt-6 overflow-x-auto border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-ink/55">
              <tr>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Season closes</th>
              </tr>
            </thead>
            <tbody>
              {THEMES.map((theme) => (
                <tr key={theme.slug} className="border-b border-line last:border-b-0">
                  <td className="px-3 py-2">
                    <Link href={`/board/${theme.slug}`} className="hover:text-ocean">
                      {theme.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-ink/70">{formatDate(theme.finaleOn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-ink/60">
          Seven modalities, four divisions, 28 weekly champions. One wave per week in each modality. Your ten best
          weekly scores in that modality decide its season.
        </p>
      </section>
      </div>
    </div>
  );
}

function topRows(bucket: Map<string, RankingRow> | undefined, count: number): RankingRow[] {
  if (!bucket) return [];
  return [...bucket.values()]
    .sort((a, b) => b.points - a.points || a.displayName.localeCompare(b.displayName, "en"))
    .slice(0, count);
}

async function loadBoard() {
  try {
    return await getHomeRankings();
  } catch {
    return null;
  }
}
