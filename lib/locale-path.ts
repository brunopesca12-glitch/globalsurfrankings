export type Locale = "en" | "pt";

/** English paths that have a Portuguese twin. Visiting one of these selects English. */
export const LOCALE_PATHS = [
  "/",
  "/about",
  "/rules",
  "/terms",
  "/privacy",
  "/sponsors",
  "/surfers",
  "/judges",
  "/faq",
  "/sign-in",
  "/sign-up",
  "/ranking",
  "/enter",
] as const;

export function barePath(path: string): string {
  if (path === "/pt") return "/";
  if (path.startsWith("/pt/")) return path.slice(3) || "/";
  return path;
}

export function isPtPath(path: string): boolean {
  return path === "/pt" || path.startsWith("/pt/");
}

/**
 * Guardian links carry their language in the URL. /pt wins. An English link stays English
 * even when the gsr-locale cookie says pt, and the reverse.
 */
export function guardianLinkLocale(pathname: string): Locale {
  let path = pathname.split("?")[0] || "/";
  if (path.startsWith("http://") || path.startsWith("https://")) {
    try {
      path = new URL(pathname).pathname;
    } catch {
      path = "/";
    }
  }
  return isPtPath(path) ? "pt" : "en";
}

/** Path selects the locale. Other screens keep the cookie, so /judge stays Portuguese after /pt. */
export function pathLocale(pathname: string, cookie: string | undefined): Locale {
  if (isPtPath(pathname)) return "pt";
  if ((LOCALE_PATHS as readonly string[]).includes(pathname)) return "en";
  return cookie === "pt" ? "pt" : "en";
}

export function toLocale(path: string, locale: Locale): string {
  const bare = barePath(path);
  const target = (LOCALE_PATHS as readonly string[]).includes(bare) ? bare : "/";
  if (locale === "en") return target;
  return target === "/" ? "/pt" : `/pt${target}`;
}

/** Prefetch and ordinary navigation must not write the locale cookie. */
export function isPrefetchRequest(headers: { get(name: string): string | null }): boolean {
  if (headers.get("next-router-prefetch")) return true;
  if (headers.get("purpose")?.toLowerCase() === "prefetch") return true;
  if ((headers.get("sec-purpose") ?? "").toLowerCase().includes("prefetch")) return true;
  return false;
}

/** The cookie changes only on the language switcher's POST. */
export function shouldSetLocaleCookie(input: { method: string; prefetch: boolean }): boolean {
  return input.method.toUpperCase() === "POST" && !input.prefetch;
}

/** Path of a server action: Next-Url, then the referer. */
export function actionPath(headerList: { get(name: string): string | null }): string {
  const nextUrl = headerList.get("next-url");
  if (nextUrl?.startsWith("/") && !nextUrl.startsWith("//")) return nextUrl;
  const referer = headerList.get("referer");
  if (!referer) return "";
  try {
    const url = new URL(referer);
    return `${url.pathname}${url.search}`;
  } catch {
    return "";
  }
}

/** Locale of the route that submitted the action. /pt wins. A hidden field does not. */
export function localeFromRoute(headerList: { get(name: string): string | null }): Locale {
  const path = actionPath(headerList).split("?")[0] ?? "";
  if (path) return isPtPath(path) ? "pt" : "en";
  return headerList.get("x-gsr-locale") === "pt" ? "pt" : "en";
}

/** Sign-in and sign-up from a /pt page. Prefetch never qualifies. */
export function shouldSetAuthLocaleCookie(headerList: { get(name: string): string | null }): boolean {
  if (isPrefetchRequest(headerList)) return false;
  const path = actionPath(headerList).split("?")[0] ?? "";
  if (isPtPath(path)) return true;
  return path === "" && headerList.get("x-gsr-locale") === "pt";
}

/** Guardian confirmations stay on /pt. Other signed-in paths keep their URL and use the cookie. */
export function keepPtPath(path: string, locale: Locale): string {
  if (locale !== "pt") return path;
  const query = path.indexOf("?");
  const pathname = query === -1 ? path : path.slice(0, query);
  const search = query === -1 ? "" : path.slice(query);
  const bare = barePath(pathname);
  const moves =
    bare === "/guardian" || bare.startsWith("/guardian/") || (LOCALE_PATHS as readonly string[]).includes(bare);
  if (!moves) return path;
  const next = bare === "/" ? "/pt" : `/pt${bare}`;
  return `${next}${search}`;
}

/** Stay on the same screen, including the query string. Public pages move between / and /pt. */
export function localeSwitchTarget(current: string, locale: Locale): string {
  const url = new URL(current, "https://gsr.surf");
  const bare = barePath(url.pathname);
  const moves = (LOCALE_PATHS as readonly string[]).includes(bare) || bare === "/guardian" || bare.startsWith("/guardian/");
  const nextPath = moves
    ? locale === "en"
      ? bare
      : bare === "/"
        ? "/pt"
        : `/pt${bare}`
    : url.pathname;
  return `${nextPath}${url.search}`;
}

/** Chrome locale. A /pt URL is Portuguese and an English public URL is English, even when the cookie disagrees. */
export function chromeLocale(pathname: string, cookie?: string): Locale {
  if (isPtPath(pathname)) return "pt";
  if ((LOCALE_PATHS as readonly string[]).includes(pathname)) return "en";
  return cookie === "pt" ? "pt" : "en";
}

/** One href for the locale. Internal links keep /pt. The language switcher posts to /api and stays put. */
export function hrefForLocale(href: string, locale: Locale): string {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/") || href.startsWith("/_next")) return href;
  const cut = [href.indexOf("?"), href.indexOf("#")].filter((index) => index >= 0);
  const splitAt = cut.length > 0 ? Math.min(...cut) : href.length;
  const path = href.slice(0, splitAt);
  const rest = href.slice(splitAt);
  const bare = barePath(path);
  if (locale !== "pt") return `${bare}${rest}`;
  if (isPtPath(path)) return `${path}${rest}`;
  return `${bare === "/" ? "/pt" : `/pt${bare}`}${rest}`;
}

/** Keep a link inside /pt when that path has a Portuguese page. Other links stay put. */
export function localeHref(path: string, currentPath: string): string {
  return hrefForLocale(path, isPtPath(currentPath) ? "pt" : "en");
}
