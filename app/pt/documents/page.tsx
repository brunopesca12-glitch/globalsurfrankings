import type { Metadata } from "next";
import { DocumentsIndex } from "@/components/DocumentsIndex";

export const metadata: Metadata = { title: "Documentos", robots: { index: false, follow: false } };

export default function PtDocumentsPage() {
  return <DocumentsIndex locale="pt" />;
}
