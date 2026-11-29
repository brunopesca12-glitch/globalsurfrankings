import type { Metadata } from "next";
import { PtJudges } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: { absolute: "Julgamento na GSR" },
  description: "O que um juiz da GSR faz. Juízes comparam as ondas. As candidaturas serão anunciadas nesta página.",
  alternates: languageAlternates("/judges"),
};

export default function Page() {
  return <PtJudges />;
}
