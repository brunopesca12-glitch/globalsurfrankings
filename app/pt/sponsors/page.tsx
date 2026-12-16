import type { Metadata } from "next";
import { PtSponsors } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";
import { loadSponsorSamples } from "@/lib/sponsor-samples";

export const metadata: Metadata = {
  title: { absolute: "Apresentador fundador — apresentando o Global Surf Rankings" },
  description: "O que é o Apresentador fundador e como falar com a GSR. A Season One não tem patrocinador.",
  alternates: languageAlternates("/sponsors"),
};

export default async function Page() {
  return <PtSponsors samples={await loadSponsorSamples()} />;
}
