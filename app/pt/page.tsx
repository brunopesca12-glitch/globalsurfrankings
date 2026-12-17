import type { Metadata } from "next";
import { HomeHero } from "@/components/desktop/HomeHero";
import { languageAlternates } from "@/lib/alternates";
import { WHAT_IS_GSR_PT } from "@/lib/home-copy";
import { listPoolClips, weekHasOpenWaves } from "@/lib/showcase-pool";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: `${WHAT_IS_GSR_PT} A inscrição é gratuita.`,
  alternates: languageAlternates("/"),
};

export default async function Page() {
  const [clips, queueOpen] = await Promise.all([listPoolClips(1), weekHasOpenWaves()]);
  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeHero locale="pt" clip={clips[0] ?? null} queueOpen={queueOpen} />
    </div>
  );
}
