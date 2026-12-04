import type { Metadata } from "next";
import { PtFaq } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";
import { shareText } from "@/lib/page-meta";

const DESCRIPTION = "Respostas para patrocinadores, surfistas e juízes no Global Surf Rankings.";

export const metadata: Metadata = {
  title: "Perguntas",
  description: DESCRIPTION,
  alternates: languageAlternates("/faq"),
  ...shareText("Perguntas · GSR™", DESCRIPTION, true),
};

export default function Page() {
  return <PtFaq />;
}
