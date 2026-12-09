import type { Metadata } from "next";
import { PtHowItWorks } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Como funciona",
  description: "A melhor onda vence. Um circuito independente de surfe. A inscrição é gratuita.",
  alternates: languageAlternates("/how-it-works"),
};

export default function Page() {
  return <PtHowItWorks />;
}
