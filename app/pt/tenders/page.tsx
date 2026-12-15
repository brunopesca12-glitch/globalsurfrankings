import type { Metadata } from "next";
import { TendersView } from "@/components/TendersView";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Editais — Global Surf Rankings",
  description: "Cadeiras, sub-rankings e lances mínimos. A Season One não tem patrocinador.",
  alternates: languageAlternates("/tenders"),
};

export default function Page() {
  return <TendersView locale="pt" />;
}
