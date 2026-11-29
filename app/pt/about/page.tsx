import type { Metadata } from "next";
import { PtAbout } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Sobre",
  description: "A melhor onda vence. Um circuito independente de surfe. A inscrição é gratuita.",
  alternates: languageAlternates("/about"),
};

export default function Page() {
  return <PtAbout />;
}
