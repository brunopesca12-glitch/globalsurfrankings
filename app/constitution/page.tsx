import type { Metadata } from "next";
import { LegalSlotPage } from "@/components/LegalSlotPage";

export const metadata: Metadata = {
  title: "Constitution",
  robots: { index: false, follow: false },
};

export default function ConstitutionPage() {
  return <LegalSlotPage slot="constitution" title="Constitution" />;
}
