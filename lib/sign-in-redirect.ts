import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { keepPtPath, LOCALE_COOKIE, signInHref, type Locale } from "@/lib/locale-path";

/**
 * Sign-in for this request. `pathLocale` is the page the visitor is on.
 * A Portuguese path wins. Otherwise the gsr-locale cookie, then Accept-Language.
 * English is the default when none of those say Portuguese.
 */
export async function redirectToSignIn(pathLocale: Locale, callbackUrl?: string): Promise<never> {
  let cookie: string | undefined;
  let acceptLanguage: string | null = null;
  try {
    cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    acceptLanguage = (await headers()).get("accept-language");
  } catch {
    cookie = undefined;
    acceptLanguage = null;
  }
  const path = signInHref({
    pathname: pathLocale === "pt" ? "/pt" : "/",
    cookie,
    acceptLanguage,
  });
  redirect(callbackUrl ? `${path}?callbackUrl=${callbackUrl}` : path);
}

/** A path that has a /pt twin keeps the locale already chosen for this page. */
export function redirectKeepingLocale(path: string, locale: Locale): never {
  redirect(keepPtPath(path, locale));
}
