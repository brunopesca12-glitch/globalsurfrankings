import type { Metadata } from "next";
import Page from "../../sign-in/page";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entre com o e-mail e a senha da sua conta de atleta na GSR.",
  alternates: languageAlternates("/sign-in"),
};

export default Page;
