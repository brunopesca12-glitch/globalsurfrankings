import type { Locale } from "@/lib/locale-path";

/**
 * /pt/judge/ballot is a real URL. Middleware rewrites it onto /judge/ballot
 * and the /pt prefix keeps the visit in Portuguese.
 */
export function judgeHomeRedirect(locale: Locale): "/pt/judge/ballot" | "/judge/ballot" {
  return locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
}
