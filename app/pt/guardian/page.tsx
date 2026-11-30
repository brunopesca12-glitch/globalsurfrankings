import type { Metadata } from "next";
import Page from "../../guardian/page";
import { guardianPageMetadata } from "@/lib/guardian-gate";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "pt", title: "À espera do responsável" });
}

export default Page;
