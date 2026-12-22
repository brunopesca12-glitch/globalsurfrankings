import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { auth } from "@/lib/auth";
import { HowItWorksGuide } from "@/components/HowItWorksGuide";

export const metadata: Metadata = { title: "How it works", alternates: languageAlternates("/how-it-works") };

export default async function HowItWorksPage() {
  const session = await auth().catch(() => null);
  return <HowItWorksGuide signedIn={Boolean(session?.user)} />;
}
