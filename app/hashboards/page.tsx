import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { getAthleteByUser, getHashtagBoard, getSeasonRankings, listHashtagCounts } from "@/lib/data";
import { prisma } from "@/lib/db";
import { RankingColumn } from "@/components/RankingColumn";
import { SubrankingsBuilder } from "@/components/SubrankingsBuilder";
import { tagRows } from "@/lib/tag-rows";
import { topTen, worldRanking } from "@/lib/ranking-columns";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { subRankingCopy } from "@/lib/sub-ranking-copy";
import type { SubRankingColumn } from "@/lib/subranking-columns";
import { cleanPicks, popularSubRankings } from "@/lib/subranking-picks";
import { withoutReservedSubrankingCounts, withoutReservedSubrankingTags } from "@/lib/reserved-subranking-tags";

export const metadata: Metadata = { title: "Sub-rankings" };

/**
 * Sub-rankings (lote 09/12 19:55 item 1; Bruno 13:15, 13:16, 16:00–16:03).
 * The page keeps everything it already had (your sub-rankings with the Season World Ranking first,
 * all sub-rankings, the explanation) and adds on top the builder: type a name, pick from the suggestions
 * (case and accent insensitive), each pick becomes a Rankings column on the right, the strip scrolls
 * sideways. Signed-in picks live in the account (SubRankingPick); visitor picks in localStorage, merged
 * into the account on sign-in. With no own tag and no pick, the most popular sub-rankings show with
 * their participant counts. The explanation ("Your tags" and the lead) sits at the end of the page.
 */
export default async function HashboardsPage() {
  const locale = await getLocale();
  const copy = subRankingCopy(locale);
  const session = await auth().catch(() => null);
  const userId = session?.user?.id ?? null;
  const athlete = userId ? await getAthleteByUser(userId).catch(() => null) : null;
  const counts = withoutReservedSubrankingCounts(await listHashtagCounts());
  const tags = counts.map((item) => item.tag).sort();
  const category = athlete ? categoryFor(athlete.birthDate, parseDateOnly(SEASON_ONE.ageAsOf)!) : null;
  const world = athlete && category ? worldRanking(await getSeasonRankings().catch(() => new Map()), category, athlete.sex) : [];
  const yours = athlete && category
    ? await Promise.all(
        withoutReservedSubrankingTags(athlete.hashtags).map(async (tag) => ({
          tag,
          board: await getHashtagBoard(tag, category, athlete.sex),
        })),
      )
    : [];

  // Builder columns: the viewer's own division, else Men's Open for visitors (same default as /ranking).
  const columnCategory = category ?? "OPEN";
  const columnSex = athlete?.sex ?? "M";
  const columns: Record<string, SubRankingColumn> = Object.fromEntries(
    await Promise.all(
      tags.map(async (tag) => {
        const rows = tagRows(await getHashtagBoard(tag, columnCategory, columnSex).catch(() => null), athlete?.id ?? null);
        const top = rows.slice(0, 10);
        const mine = top.some((row) => row.me) ? null : (rows.find((row) => row.me) ?? null);
        const column: SubRankingColumn = {
          tag,
          subtitle: CATEGORY_LABEL[columnCategory],
          rows: top,
          mine,
          seeHref: `/hashboards/${tag}?category=${columnCategory}&sex=${columnSex}`,
        };
        return [tag, column] as const;
      }),
    ),
  );
  let accountPicks: string[] = [];
  if (userId) {
    const row = await prisma.subRankingPick.findUnique({ where: { userId } }).catch(() => null);
    accountPicks = cleanPicks(tags, row?.tags ?? []);
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-5 px-4 py-6 md:px-10 md:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{copy.listTitle}</h1>
          <p className="mt-1 text-[13px] text-[#59636a]">
            {locale === "pt" ? "Seus sub-rankings lado a lado · top 10 de cada" : "Your sub-rankings side by side · top 10 of each"}
          </p>
        </div>
      </div>

      <SubrankingsBuilder
        locale={locale}
        allTags={tags}
        columns={columns}
        signedIn={Boolean(userId)}
        accountPicks={accountPicks}
        ownTags={withoutReservedSubrankingTags(athlete?.hashtags ?? [])}
        popular={popularSubRankings(counts)}
      />

      {athlete && category ? (
        <section className="pt-5" data-testid="subranking-yours">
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
                  testId={`subranking-column-own-${tag}`}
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
        <p className="pt-2 text-sm text-ink/70">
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

      <section className="pt-7" data-testid="subranking-all">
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

      {/* Bruno 09/12 16:01 + 16:03: the explanation moves to the end; the sub-rankings themselves are on top. */}
      <section className="border-t border-line pt-8" data-testid="subranking-explainer">
        <p className="text-xs uppercase tracking-[0.22em] text-gold">{copy.kicker}</p>
        <p className="mt-3 max-w-2xl text-ink/80">{copy.lead}</p>
      </section>
    </div>
  );
}
