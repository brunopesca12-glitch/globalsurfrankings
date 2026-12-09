import type { Metadata } from "next";
import { HomeBoard } from "@/components/HomeBoard";
import { HomeShowcase } from "@/components/HomeShowcase";
import { languageAlternates } from "@/lib/alternates";
import { auth } from "@/lib/auth";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { WHAT_IS_GSR_PT } from "@/lib/home-copy";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: `${WHAT_IS_GSR_PT} A inscrição é gratuita.`,
  alternates: languageAlternates("/"),
};

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

export default async function Page() {
  const session = await auth().catch(() => null);
  const editions = await rankings();
  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeBoard locale="pt" signedIn={Boolean(session?.user)} editions={editions} />
      <section id="list" data-testid="home-green" className="scroll-mt-24 bg-ocean text-paper">
        <HomeShowcase locale="pt" />
      </section>
    </div>
  );
}
