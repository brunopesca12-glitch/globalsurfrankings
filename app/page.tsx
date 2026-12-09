import type { Metadata } from "next";
import { HomeBoard } from "@/components/HomeBoard";
import { HomeShowcase } from "@/components/HomeShowcase";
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

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const editions = await rankings();

  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeBoard locale="en" signedIn={Boolean(session?.user)} editions={editions} />
      <section id="list" data-testid="home-green" className="scroll-mt-24 bg-ocean text-paper">
        <HomeShowcase locale="en" />
      </section>
    </div>
  );
}
