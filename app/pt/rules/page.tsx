import type { Metadata } from "next";
import { PtRules } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Regras",
  description: "As regras da GSR. A inscrição é gratuita. Juízes encaixam cada onda numa lista.",
  alternates: languageAlternates("/rules"),
};

export default function Page() {
  return <PtRules />;
}
