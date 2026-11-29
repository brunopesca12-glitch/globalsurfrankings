import type { Metadata } from "next";
import Page from "../../enter/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Inscrever uma onda",
  description: "Envie o arquivo original da câmera, inteiro, sem cortes. A inscrição é gratuita.",
  alternates: languageAlternates("/enter"),
};

export default Page;
