import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { getAthleteByUser, getHashtagBoard, getSeasonRankings, listHashtags } from "@/lib/data";
import { RankingColumn } from "@/components/RankingColumn";
import { tagRows } from "@/lib/tag-rows";
import { topTen, worldRanking } from "@/lib/ranking-columns";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { subRankingCopy } from "@/lib/sub-ranking-copy";

export const metadata: Metadata = { title: "Sub-rankings" };

export default async function HashboardsPage() {
  const locale = await getLocale();
  const copy = subRankingCopy(locale);
  const session = await auth();
  const athlete = session?.user ? await getAthleteByUser(session.user.id) : null;
  const tags = await listHashtags();
  const category = athlete ? categoryFor(athlete.birthDate, parseDateOnly(SEASON_ONE.ageAsOf)!) : null;
  const world = athlete && category ? worldRanking(await getSeasonRankings().catch(() => new Map()), category, athlete.sex) : [];
  const yours = athlete && category
    ? await Promise.all(
        athlete.hashtags.map(async (tag) => ({
          tag,
          board: await getHashtagBoard(tag, category, athlete.sex),
        })),
      )
    : [];

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 md:px-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{copy.kicker}</p>
      <h1 className="mt-2 font-serif text-5xl">{copy.listTitle}</h1>
      <p className="mt-4 max-w-2xl text-ink/80">{copy.lead}</p>

      {athlete && category ? (
        <section className="mt-10">
          <h2 className="font-serif text-3xl">{copy.yoursHeading}</h2>
          <p className="mt-2 text-sm text-ink/60">
            {CATEGORY_LABEL[category]}
          </p>
          {yours.length === 0 ? (
            <p className="mt-4 border border-line bg-white px-4 py-6 text-sm text-ink/70">
              {copy.emptyBefore}
              <Link href={keepPtPath("/profile", locale)} className="text-ocean">
                {copy.emptyLink}
              </Link>
              {copy.emptyAfter}
            </p>
          ) : null}
          {/* Bruno 08/12 22:50 + 09/12 10:02: columns side by side, the Season World Ranking first and highlighted, your name always in bold. */}
          <div className="mt-4 grid gap-4 md:grid-cols-3" data-testid="subranking-columns">
            {(() => {
              const { top, mine } = topTen(world, athlete.id);
              return (
                <RankingColumn
                  testId="subranking-column-world"
                  title={locale === "pt" ? "Ranking Mundial da Temporada" : "Season World Ranking"}
                  subtitle={CATEGORY_LABEL[category]}
                  rows={top}
                  mine={mine}
                  highlight
                  seeHref={`/ranking?theme=world&division=${category}_${athlete.sex}`}
                  seeLabel={locale === "pt" ? "Ver ranking completo" : "See full ranking"}
                  emptyLabel={locale === "pt" ? "Ninguém pontuou ainda." : "No points yet."}
                />
              );
            })()}
            {yours.map(({ tag, board }) => {
              const rows = tagRows(board, athlete.id);
              const top = rows.slice(0, 10);
              const mineRow = top.some((row) => row.me) ? null : (rows.find((row) => row.me) ?? null);
              return (
                <RankingColumn
                  key={tag}
                  testId={`subranking-column-${tag}`}
                  title={`#${tag}`}
                  subtitle={rows.some((row) => row.me) ? `${CATEGORY_LABEL[category]} · ${rows.length}` : copy.notOnYet}
                  rows={top}
                  mine={mineRow}
                  seeHref={`/hashboards/${tag}?category=${category}&sex=${athlete.sex}`}
                  seeLabel={locale === "pt" ? "Ver sub-ranking completo" : "See full sub-ranking"}
                  emptyLabel={locale === "pt" ? `Ninguém colocado em #${tag} ainda.` : `Nobody placed on #${tag} yet.`}
                />
              );
            })}
          </div>
        </section>
      ) : (
        <p className="mt-6 text-sm text-ink/70">
          <Link href="/sign-in" className="text-ocean">
            {copy.signIn}
          </Link>{" "}
          {copy.signInSee}{" "}
          <Link href="/enter" className="text-ocean">
            {copy.enterWave}
          </Link>{" "}
          {copy.signInOr}{" "}
          <Link href="/judge" className="text-ocean">
            {copy.judge}
          </Link>{" "}
          {copy.signInAfter}
        </p>
      )}

      <section className="mt-12">
        <h2 className="font-serif text-3xl">{copy.allHeading}</h2>
        {tags.length === 0 ? (
          <p className="mt-3 text-sm text-ink/60">No hashtags on the circuit yet.</p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {tags.map((tag) => (
              <Link key={tag} href={`/hashboards/${tag}`} className="border border-line px-3 py-1 hover:border-ocean">
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
