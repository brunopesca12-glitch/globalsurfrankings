import type { Metadata } from "next";
import { PtJudges } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: { absolute: "Julgamento na GSR" },
  description: "O que um juiz da GSR faz. Juízes encaixam cada onda numa lista.",
  alternates: languageAlternates("/judges"),
};

export default function Page() {
  return <PtJudges />;
}
