import type { Metadata } from "next";
import { DocumentsIndex } from "@/components/DocumentsIndex";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Documentos", robots: { index: false, follow: false } };

export default async function DocumentosPage() {
  return <DocumentsIndex locale={await getLocale()} />;
}
