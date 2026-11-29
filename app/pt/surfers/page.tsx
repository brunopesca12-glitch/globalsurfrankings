import type { Metadata } from "next";
import { PtSurfers } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Surfistas",
  description: "Como inscrever uma onda na GSR. A inscrição é gratuita. O arquivo original da câmera, inteiro, sem cortes.",
  alternates: languageAlternates("/surfers"),
};

export default function Page() {
  return <PtSurfers />;
}
