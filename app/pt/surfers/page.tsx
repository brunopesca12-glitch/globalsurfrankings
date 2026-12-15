import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Surfistas",
  description: "Como inscrever uma onda na GSR. A inscrição é gratuita. O arquivo original da câmera, cortado só no início e no fim da onda, sem nenhuma edição dentro da onda.",
  alternates: languageAlternates("/surfers"),
};


/**
 * GD-86 item 4 (Bruno 13/12 11:00): Surfistas left the footer menu and its text moved into Rules.
 * The old route stays and redirects (308) to /pt/rules#surfers. The text lives in components/pt/audience.tsx.
 */
export default function Page(): never {
  permanentRedirect("/pt/rules#surfers");
}
