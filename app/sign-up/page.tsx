import { redirect } from "next/navigation";
import { getLocale } from "@/lib/locale";

export default async function RegisterPage() {
  redirect((await getLocale()) === "pt" ? "/pt/sign-in" : "/sign-in");
}
