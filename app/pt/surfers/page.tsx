import type { Metadata } from "next";
import { PtSurfers } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Surfistas" };

export default function Page() {
  return <PtSurfers />;
}
