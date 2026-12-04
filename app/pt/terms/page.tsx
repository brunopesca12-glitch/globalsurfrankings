import type { Metadata } from "next";
import { PtTerms } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Termos de uso da GSR, versão 2026-12-04. Minuta em revisão jurídica.",
  alternates: languageAlternates("/terms"),
};

export default function Page() {
  return <PtTerms />;
}
