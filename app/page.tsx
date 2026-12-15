import type { Metadata } from "next";
import { HomeBoard } from "@/components/HomeBoard";
import { HomeShowcase } from "@/components/HomeShowcase";
import { RankingsSection } from "@/components/RankingsSection";
import { auth } from "@/lib/auth";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { languageAlternates } from "@/lib/alternates";
import { WHAT_IS_GSR } from "@/lib/home-copy";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — the weekly global surf ranking" },
  description: WHAT_IS_GSR.title,
  alternates: languageAlternates("/"),
};

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ division?: string }>;
}) {
  const session = await auth().catch(() => null);
  const [editions, query] = await Promise.all([rankings(), searchParams ?? Promise.resolve({} as { division?: string })]);

  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeBoard locale="en" signedIn={Boolean(session?.user)} editions={editions} />
      <section id="list" data-testid="home-green" className="scroll-mt-24 bg-ocean text-paper">
        <HomeShowcase locale="en" />
      </section>
      {/* Item 8 (PACOTE_DEV_PENDENTE.md line 452): scrolling down, after the videos, the Rankings section. */}
      <RankingsSection locale="en" editions={editions} division={query.division} basePath="/" />
    </div>
  );
}
