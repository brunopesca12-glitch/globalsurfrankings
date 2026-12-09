import type { Metadata } from "next";
import { AboutManifesto } from "@/components/AboutManifesto";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = { title: "About", alternates: languageAlternates("/about") };

export default async function AboutPage() {
  return <AboutManifesto locale="en" />;
}
