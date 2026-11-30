import type { Metadata } from "next";
import Page from "../../ranking/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Rankings",
  description: "Campeonato da temporada da GSR. Quatro rankings mundiais por modalidade.",
  alternates: languageAlternates("/ranking"),
};

export default Page;
