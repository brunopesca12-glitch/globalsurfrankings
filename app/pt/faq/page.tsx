import type { Metadata } from "next";
import { PtFaq } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Perguntas",
  description: "Respostas para patrocinadores, surfistas e juízes no Global Surf Rankings.",
  alternates: languageAlternates("/faq"),
};

export default function Page() {
  return <PtFaq />;
}
