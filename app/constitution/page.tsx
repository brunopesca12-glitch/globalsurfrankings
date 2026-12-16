import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ConstitutionPage() {
  redirect(keepPtPath("/rules", await getLocale()));
}
