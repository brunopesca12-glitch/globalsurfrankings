import type { Metadata } from "next";
import { PtHome } from "@/components/pt/Pages";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: "A GSR é o ranking mundial semanal do surfe por envio de vídeo.",
};

export default function Page() {
  return <PtHome />;
}
