import type { Metadata } from "next";
import { PtAbout } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Sobre",
  description: "84% de toda receita volta para a comunidade do surfe. Open Execution.",
  alternates: languageAlternates("/about"),
};

export default function Page() {
  return <PtAbout />;
}
