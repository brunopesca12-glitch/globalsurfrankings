import type { Metadata } from "next";
import { DocumentsIndex } from "@/components/DocumentsIndex";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Documents",
  alternates: languageAlternates("/documents"),
  robots: { index: false, follow: false },
};

export default function DocumentsPage() {
  return <DocumentsIndex locale="en" />;
}
