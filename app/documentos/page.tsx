import type { Metadata } from "next";
import { LegalSlotPage } from "@/components/LegalSlotPage";

export const metadata: Metadata = {
  title: "Documentos",
  robots: { index: false, follow: false },
};

export default function DocumentosPage() {
  return <LegalSlotPage slot="documentos" title="Documentos" />;
}
