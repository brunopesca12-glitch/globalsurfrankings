import { headers } from "next/headers";
import type { Locale } from "@/lib/locale-path";

export async function getLocale(): Promise<Locale> {
  try {
    return (await headers()).get("x-gsr-locale") === "pt" ? "pt" : "en";
  } catch {
    return "en";
  }
}
