import type { Metadata } from "next";
import { PtTerms } from "@/components/pt/Pages";
import { TERMS_VERSION } from "@/lib/legal";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: `Termos de uso da GSR, versão ${TERMS_VERSION}. Minuta em revisão jurídica.`,
  alternates: languageAlternates("/terms"),
};

export default function Page() {
  return <PtTerms />;
}
