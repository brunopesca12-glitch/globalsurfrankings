import type { Metadata } from "next";
import { SponsorsView } from "@/components/SponsorsView";
import { languageAlternates } from "@/lib/alternates";
import { loadSponsorSamples } from "@/lib/sponsor-samples";

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — presenting Global Surf Rankings" },
  description: "What the Founding Presenter is and how to talk to GSR. Season One has no sponsor.",
  alternates: languageAlternates("/sponsors"),
};

export default async function SponsorsPage() {
  return <SponsorsView samples={await loadSponsorSamples()} />;
}
