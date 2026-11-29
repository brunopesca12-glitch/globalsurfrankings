import type { Metadata } from "next";
import { PtAbout } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Sobre" };

export default function Page() {
  return <PtAbout />;
}
