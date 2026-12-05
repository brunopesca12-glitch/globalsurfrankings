import type { Locale } from "@/lib/locale-path";

/**
 * /pt/judge and its children are real URLs. Middleware rewrites them onto
 * /judge, and the /pt prefix keeps the visit in Portuguese.
 */
export function judgeHomeRedirect(locale: Locale): "/pt/judge/ballot" | "/judge/ballot" {
  return locale === "pt" ? "/pt/judge/ballot" : "/judge/ballot";
}

export function judgeWelcomeRedirect(locale: Locale): "/pt/judge/welcome" | "/judge/welcome" {
  return locale === "pt" ? "/pt/judge/welcome" : "/judge/welcome";
}

export function judgeSectionRedirect(locale: Locale): "/pt/judge" | "/judge" {
  return locale === "pt" ? "/pt/judge" : "/judge";
}
