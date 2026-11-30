import type { Metadata } from "next";
import Page from "../../../guardian/manage/page";
import { guardianPageMetadata } from "@/lib/guardian-gate";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "pt", title: "Responsável", referrer: "no-referrer" });
}

export default Page;
