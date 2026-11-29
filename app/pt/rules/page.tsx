import type { Metadata } from "next";
import { PtRules } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Regras" };

export default function Page() {
  return <PtRules />;
}
