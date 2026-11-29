import type { Metadata } from "next";
import { PtJudges } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Julgamento na GSR" };

export default function Page() {
  return <PtJudges />;
}
