import type { Metadata } from "next";
import { DesktopLeaderboard } from "@/components/desktop/DesktopLeaderboard";
import { auth } from "@/lib/auth";
import { languageAlternates } from "@/lib/alternates";
import { loadLeaderboardWeekPoints } from "@/lib/desktop-leaderboard-data";
import { getSeasonRankings, listHashtagCounts } from "@/lib/data";
import { readFoundingPresenter } from "@/lib/founding-presenter";
import { WHAT_IS_GSR_PT } from "@/lib/home-copy";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: `${WHAT_IS_GSR_PT} A inscrição é gratuita.`,
  alternates: languageAlternates("/"),
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; division?: string; country?: string }>;
}) {
  const query = await searchParams;
  const [editions, weekPoints, tags, session] = await Promise.all([
    getSeasonRankings().catch(() => new Map()),
    loadLeaderboardWeekPoints(),
    listHashtagCounts().catch(() => []),
    auth().catch(() => null),
  ]);
  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <DesktopLeaderboard
        locale="pt"
        editions={editions}
        weekPoints={weekPoints}
        tags={tags}
        division={query.division}
        theme={query.theme}
        country={query.country}
        signedIn={Boolean(session?.user)}
        presenter={readFoundingPresenter()}
      />
    </div>
  );
}
