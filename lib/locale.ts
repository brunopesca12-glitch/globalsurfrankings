import { cookies, headers } from "next/headers";
import {
  actionPath,
  guardianLinkLocale,
  LOCALE_COOKIE,
  localeCookieOptions,
  localeFromRoute,
  shouldSetAuthLocaleCookie,
  type Locale,
} from "@/lib/locale-path";

export async function getLocale(): Promise<Locale> {
  return "en";
}

/** Public visits stay in English. */
export async function localeFromCookieAndLanguage(): Promise<Locale> {
  return "en";
}

/** Locale of the page that submitted this server action. */
export async function actionLocale(): Promise<Locale> {
  return "en";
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
