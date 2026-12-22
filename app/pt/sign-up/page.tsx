import type { Metadata } from "next";
import Page from "../../sign-up/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie uma conta de atleta. A inscrição é gratuita.",
  alternates: languageAlternates("/sign-up"),
};

export default Page;
