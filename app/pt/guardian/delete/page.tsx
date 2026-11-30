import type { Metadata } from "next";
import Page from "../../../guardian/delete/page";
import { guardianPageMetadata } from "@/lib/guardian-gate";

export async function generateMetadata(): Promise<Metadata> {
  return guardianPageMetadata({ locale: "pt", title: "Apagar a conta de um menor" });
}

export default Page;
