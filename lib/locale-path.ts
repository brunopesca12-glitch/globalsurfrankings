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

/** Keep a link inside /pt when that path has a Portuguese page. Other links stay put. */
export function localeHref(path: string, currentPath: string): string {
  if (!isPtPath(currentPath)) return path;
  const bare = barePath(path);
  if (!(LOCALE_PATHS as readonly string[]).includes(bare)) return path;
  return toLocale(bare, "pt");
}
