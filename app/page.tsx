import type { Metadata } from "next";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { auth } from "@/lib/auth";
import { languageAlternates } from "@/lib/alternates";
import { loadLeaderboardWeekPoints } from "@/lib/desktop-leaderboard-data";
import { getSeasonRankings, listHashtagCounts } from "@/lib/data";
import { readFoundingPresenter } from "@/lib/founding-presenter";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import type { Locale } from "@/lib/locale-path";
import { loadThisWeekBoard } from "@/lib/published-waves";
import { readRankingDivision } from "@/lib/ranking-divisions";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — the weekly global surf ranking" },
  description: WHAT_IS_GSR.title,
  alternates: languageAlternates("/"),
};

async function leaderboard(
  locale: Locale,
  query: { theme?: string; division?: string; country?: string; twWeek?: string; twDivision?: string },
) {
  const chosen = readRankingDivision(query.twDivision ?? query.division, locale);
  const week = query.twWeek ? Number(query.twWeek) : null;
  const [editions, weekPoints, tags, session, thisWeek] = await Promise.all([
    getSeasonRankings().catch(() => new Map()),
    loadLeaderboardWeekPoints(),
    listHashtagCounts().catch(() => []),
    auth().catch(() => null),
    loadThisWeekBoard({
      divisionCategory: chosen.category,
      divisionSex: chosen.sex,
      week: Number.isInteger(week) ? week : null,
      locale,
    }),
  ]);
  return (
    <DesktopLeaderboard
      locale={locale}
      editions={editions}
      weekPoints={weekPoints}
      tags={tags}
      division={query.division}
      theme={query.theme}
      country={query.country}
      signedIn={Boolean(session?.user)}
      presenter={readFoundingPresenter()}
      thisWeek={thisWeek}
      thisWeekDivision={chosen.id}
    />
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; division?: string; country?: string; twWeek?: string; twDivision?: string }>;
}) {
  return <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">{await leaderboard("en", await searchParams)}</div>;
}
