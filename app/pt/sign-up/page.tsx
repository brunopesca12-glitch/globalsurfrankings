import type { Metadata } from "next";
import Page from "../../sign-up/page";
import { languageAlternates } from "@/lib/alternates";
import { portugueseSignUpDescription } from "@/lib/sign-up-meta";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Criar conta",
    description: portugueseSignUpDescription(),
    alternates: languageAlternates("/sign-up"),
  };
}

export default Page;
