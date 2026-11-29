import type { Metadata } from "next";
import { LegalSlotPage } from "@/components/LegalSlotPage";

export const metadata: Metadata = {
  title: "Regulamento",
  robots: { index: false, follow: false },
};

export default function RegulamentoPage() {
  return <LegalSlotPage slot="regulamento" title="Regulamento" />;
}
