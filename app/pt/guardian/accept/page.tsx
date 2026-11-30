import type { Metadata } from "next";
import Page from "../../../guardian/accept/page";
import { guardianPageMetadata } from "@/lib/guardian-gate";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "pt", title: "Aceite do responsável" });
}

export default Page;
