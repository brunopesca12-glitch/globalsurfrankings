import type { Metadata } from "next";
import Page from "../../enter/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Inscrever uma onda",
  description: "Envie o arquivo original da câmera, inteiro, sem cortes. A inscrição é gratuita.",
  alternates: languageAlternates("/enter"),
};

// Same intake as /enter. Segment config is read from this file, not from the re-exported page.
export const maxDuration = 300;

export default Page;
