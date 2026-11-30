import type { Metadata } from "next";
import Page from "../../sign-up/page";
import { signUpMetadata } from "@/lib/sign-up-meta";

export async function generateMetadata(): Promise<Metadata> {
  return signUpMetadata("pt");
}

export default Page;
