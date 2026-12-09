import type { Metadata } from "next";
import { PtSponsors } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";
import { loadSponsorSamples } from "@/lib/sponsor-samples";

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — apresentando o Global Surf Rankings" },
  description: "O que é o Founding Presenter e como falar com a GSR. A Season One não tem patrocinador.",
  alternates: languageAlternates("/sponsors"),
};

export default async function Page() {
  return <PtSponsors samples={await loadSponsorSamples()} />;
}
