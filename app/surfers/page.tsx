import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Surfers",
  description: "How to enter Global Surf Rankings: one raw unpublished wave per week per modality, divisions, guardians, verdicts, and receipts.",
  alternates: languageAlternates("/surfers"),
};


/**
 * GD-86 item 4 (Bruno 13/12 11:00): Surfers left the footer menu and its text moved into Rules.
 * The old route stays and redirects (308) to /rules#surfers. The text lives in components/SurfersGuide.tsx.
 */
export default function Page(): never {
  permanentRedirect("/rules#surfers");
}
