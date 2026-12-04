import { cookies, headers } from "next/headers";
import {
  actionPath,
  barePathLocale,
  guardianLinkLocale,
  LOCALE_COOKIE,
  localeCookieOptions,
  localeFromRoute,
  shouldSetAuthLocaleCookie,
  type Locale,
} from "@/lib/locale-path";

export async function getLocale(): Promise<Locale> {
  try {
    return (await headers()).get("x-gsr-locale") === "pt" ? "pt" : "en";
  } catch {
    return "en";
  }
}

/** Cookie, then Accept-Language, then English. Used when the path itself does not carry /pt. */
export async function localeFromCookieAndLanguage(): Promise<Locale> {
  try {
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    const acceptLanguage = (await headers()).get("accept-language");
    return barePathLocale({ cookie, acceptLanguage });
  } catch {
    return "en";
  }
}

/** Locale of the page that submitted this server action. */
export async function actionLocale(): Promise<Locale> {
  return localeFromRoute(await headers());
}

/** Locale of a guardian link. The URL wins over the cookie. */
export async function guardianPageLocale(): Promise<Locale> {
  const headerList = await headers();
  const path = headerList.get("x-gsr-pathname") || actionPath(headerList);
  return guardianLinkLocale(path);
}

/** Remember Portuguese when the sign-in or sign-up post came from a /pt page. */
export async function rememberAuthLocale(): Promise<Locale> {
  const headerList = await headers();
  const locale = localeFromRoute(headerList);
  if (shouldSetAuthLocaleCookie(headerList)) {
    const jar = await cookies();
    jar.set(LOCALE_COOKIE, "pt", localeCookieOptions());
  }
  return locale;
}
