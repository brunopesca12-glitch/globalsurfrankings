import type { Metadata } from "next";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { auth } from "@/lib/auth";
import { languageAlternates } from "@/lib/alternates";
import { loadLeaderboardWeekPoints } from "@/lib/desktop-leaderboard-data";
import { getAthleteByUser, getSeasonRankings, listHashtagCounts } from "@/lib/data";
import { readFoundingPresenter } from "@/lib/founding-presenter";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import type { Locale } from "@/lib/locale-path";
import { loadThisWeekBoard } from "@/lib/published-waves";
import { readRankingDivision } from "@/lib/ranking-divisions";
import { loadSubRankingsHome, type SubRankingsHomeData } from "@/lib/subranking-board";
import { prisma } from "@/lib/db";
import { ageOn } from "@/lib/category";
import { inducedDivision } from "@/lib/category";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — the weekly global surf ranking" },
  description: WHAT_IS_GSR.title,
  alternates: languageAlternates("/"),
};

const EMPTY_SUBRANKINGS: SubRankingsHomeData = {
  featuredSpots: [],
  featuredCrews: [],
  yoursSpots: [],
  yoursCrews: [],
  signedIn: false,
  hasMembership: false,
  panels: {},
  defaultTag: null,
  viewerDivision: "OPEN_M",
  searchItems: [],
};

async function leaderboard(
  locale: Locale,
  query: { theme?: string; division?: string; country?: string; twWeek?: string; twDivision?: string },
) {
  const sessionEarly = await auth().catch(() => null);
  const athleteEarly = sessionEarly?.user?.id ? await getAthleteByUser(sessionEarly.user.id).catch(() => null) : null;
  const defaultDivision =
    !query.division && athleteEarly
      ? `${inducedDivision(ageOn(athleteEarly.birthDate, new Date()))}_${athleteEarly.sex}`
      : query.division;
  const chosen = readRankingDivision(query.twDivision ?? defaultDivision, locale);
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
  const athlete = athleteEarly;
  const countryGroups = await prisma.athlete.groupBy({ by: ["country"], _count: { _all: true } }).catch(() => []);
  const countryCounts = Object.fromEntries(countryGroups.map((row) => [row.country, row._count._all]));
  const subrankings = await loadSubRankingsHome({
    signedIn: Boolean(session?.user),
    viewerId: athlete?.id ?? null,
    viewerHashtags: athlete?.hashtags ?? [],
    viewerDivision: chosen.id,
    category: chosen.category,
    sex: chosen.sex,
  }).catch(() => ({ ...EMPTY_SUBRANKINGS, signedIn: Boolean(session?.user), viewerDivision: chosen.id }));
  return (
    <DesktopLeaderboard
      locale={locale}
      editions={editions}
      weekPoints={weekPoints}
      tags={tags}
      division={defaultDivision}
      countryCounts={countryCounts}
      theme={query.theme}
      country={query.country}
      signedIn={Boolean(session?.user)}
      presenter={readFoundingPresenter()}
      thisWeek={thisWeek}
      thisWeekDivision={chosen.id}
      subrankings={subrankings}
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
