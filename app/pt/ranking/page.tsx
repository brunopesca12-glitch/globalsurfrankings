import type { Metadata } from "next";
import Page from "../../ranking/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Rankings",
  description: "Campeonato da temporada da GSR. Rankings mundiais por modalidade e divisão.",
  alternates: languageAlternates("/ranking"),
};

export default Page;
