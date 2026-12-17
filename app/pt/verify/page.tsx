import type { Metadata } from "next";
import Page from "../../verify/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Conferir um recibo",
  description: "Recalcule o hash de um voto a partir da linha canônica. Nada aqui precisa de conta.",
  alternates: languageAlternates("/verify"),
};

export default Page;
