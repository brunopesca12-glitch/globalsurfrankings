import type { Metadata } from "next";
import { PtPrivacy } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Privacidade",
  description: "Política de privacidade da GSR, versão 2026-11-29. Controlador, encarregado e transferência internacional.",
  alternates: languageAlternates("/privacy"),
};

export default function Page() {
  return <PtPrivacy />;
}