import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: { absolute: "Judging at GSR" },
  description: "What a GSR judge does. Judges place each wave in a list.",
  alternates: languageAlternates("/judges"),
};


/**
 * GD-86 item 4 (Bruno 13/12 11:00): Judges left the footer menu and its text moved into Rules.
 * The old route stays and redirects (308) to /rules#judges. The text lives in components/JudgesGuide.tsx.
 */
export default function Page(): never {
  permanentRedirect("/rules#judges");
}
