import type { Metadata } from "next";
import { PtTerms } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Termos de uso" };

export default function Page() {
  return <PtTerms />;
}
