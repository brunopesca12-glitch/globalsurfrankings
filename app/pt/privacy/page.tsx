import type { Metadata } from "next";
import { PtPrivacy } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Privacidade" };

export default function Page() {
  return <PtPrivacy />;
}
