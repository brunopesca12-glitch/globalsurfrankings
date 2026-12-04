import type { Metadata } from "next";
import { PtRules } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";
import { shareText } from "@/lib/page-meta";

const DESCRIPTION = "As regras da GSR. A inscrição é gratuita. Juízes encaixam cada onda numa lista.";

export const metadata: Metadata = {
  title: "Regras",
  description: DESCRIPTION,
  alternates: languageAlternates("/rules"),
  ...shareText("Regras · GSR™", DESCRIPTION, true),
};

export default function Page() {
  return <PtRules />;
}
