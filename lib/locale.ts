import { cookies, headers } from "next/headers";
import { localeFromRoute, shouldSetAuthLocaleCookie, type Locale } from "@/lib/locale-path";

export async function getLocale(): Promise<Locale> {
  try {
    return (await headers()).get("x-gsr-locale") === "pt" ? "pt" : "en";
  } catch {
    return "en";
  }
}

/** Locale of the page that submitted this server action. */
export async function actionLocale(): Promise<Locale> {
  return localeFromRoute(await headers());
}

/** Remember Portuguese when the sign-in or sign-up post came from a /pt page. */
export async function rememberAuthLocale(): Promise<Locale> {
  const headerList = await headers();
  const locale = localeFromRoute(headerList);
  if (shouldSetAuthLocaleCookie(headerList)) {
    const jar = await cookies();
    jar.set("gsr-locale", "pt", { path: "/", sameSite: "lax" });
  }
  return locale;
}
