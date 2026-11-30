import type { Metadata } from "next";
import { PtSponsors } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: { absolute: "Founding Presenter — apresentando o Global Surf Rankings" },
  description: "O que é o Founding Presenter e como falar com a GSR. A Season One está prevista para abrir em 1º de janeiro de 2027.",
  alternates: languageAlternates("/sponsors"),
};

export default function Page() {
  return <PtSponsors />;
}
