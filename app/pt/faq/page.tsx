import type { Metadata } from "next";
import { PtFaq } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Perguntas" };

export default function Page() {
  return <PtFaq />;
}
