import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: { absolute: "Julgamento na GSR" },
  description: "O que um juiz da GSR faz. Juízes encaixam cada onda numa lista.",
  alternates: languageAlternates("/judges"),
};


/**
 * GD-86 item 4 (Bruno 13/12 11:00): Juízes left the footer menu and its text moved into Rules.
 * The old route stays and redirects (308) to /pt/rules#judges. The text lives in components/pt/audience.tsx.
 */
export default function Page(): never {
  permanentRedirect("/pt/rules#judges");
}
