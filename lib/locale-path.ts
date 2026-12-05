export type Locale = "en" | "pt";

/** English paths that have a Portuguese twin. Visiting one of these selects English. */
export const LOCALE_PATHS = [
  "/",
  "/about",
  "/rules",
  "/constitution",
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
  "/my-waves",
  "/profile",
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

/**
 * The highest-quality tag in an Accept-Language header, or "" when the header is empty.
 * Equal qualities keep the earlier tag, which is how the header ranks them.
 */
export function preferredLanguageTag(header: string | null | undefined): string {
  if (!header) return "";
  let best = { tag: "", quality: -1, index: Number.POSITIVE_INFINITY };
  header.split(",").forEach((part, index) => {
    const [rawTag, ...params] = part.trim().split(";");
    const tag = rawTag.trim().toLowerCase();
    if (!tag) return;
    const qParam = params.map((item) => item.trim()).find((item) => item.startsWith("q="));
    const quality = qParam ? Number(qParam.slice(2)) : 1;
    if (!Number.isFinite(quality) || quality <= 0) return;
    if (quality > best.quality || (quality === best.quality && index < best.index)) {
      best = { tag, quality, index };
    }
  });
  return best.tag;
}

/** True when the visitor's preferred language is Portuguese. English stays the default. */
export function prefersPortuguese(header: string | null | undefined): boolean {
  const tag = preferredLanguageTag(header);
  return tag === "pt" || tag.startsWith("pt-");
}

/**
 * Locale for a URL with no /pt prefix. The gsr-locale cookie wins, then
 * Accept-Language, then English. An explicit English cookie is not overridden
 * by Accept-Language. This is the same order bare /enter uses for sign-in.
 */
export function barePathLocale(input: { cookie?: string | null; acceptLanguage?: string | null }): Locale {
  if (input.cookie === "pt") return "pt";
  if (input.cookie !== "en" && prefersPortuguese(input.acceptLanguage)) return "pt";
  return "en";
}

/**
 * Unsigned visits, and a stale session whose account row is gone, sign in on /pt
 * when the path, the gsr-locale cookie, the referer, or Accept-Language says Portuguese.
 * An explicit English cookie is not overridden by Accept-Language. Otherwise English.
 */
export function signInHref(input: {
  pathname: string;
  cookie?: string | null;
  referer?: string | null;
  acceptLanguage?: string | null;
}): string {
  if (isPtPath(input.pathname) || input.cookie === "pt") return "/pt/sign-in";
  if (input.referer) {
    try {
      if (isPtPath(new URL(input.referer).pathname)) return "/pt/sign-in";
    } catch {
      return "/sign-in";
    }
  }
  if (input.cookie !== "en" && prefersPortuguese(input.acceptLanguage)) return "/pt/sign-in";
  return "/sign-in";
}

/** /pt/judge and its children render the English route with the Portuguese header. */
export function portugueseJudgeRewrite(pathname: string): string | null {
  if (pathname === "/pt/judge" || pathname.startsWith("/pt/judge/")) return pathname.slice(3);
  return null;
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

/**
 * Keep a link inside /pt when that path has a Portuguese page.
 * A Portuguese screen whose URL has no /pt prefix (/judge, /lineup)
 * still counts: the cookie already selected Portuguese. Pages with no twin stay put.
 */
export function localeHref(path: string, currentPath: string, locale: Locale = "en"): string {
  if (!isPtPath(currentPath) && locale !== "pt") return path;
  const bare = barePath(path);
  if (!(LOCALE_PATHS as readonly string[]).includes(bare)) return path;
  return toLocale(bare, "pt");
}
