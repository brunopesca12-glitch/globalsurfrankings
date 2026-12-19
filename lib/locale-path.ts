export type Locale = "en" | "pt";

/** English paths that have a Portuguese twin. Visiting one of these selects English. */
export const LOCALE_PATHS = [
  "/",
  "/athlete/[slug]",
  "/about",
  "/how-it-works",
  "/rules",
  "/constitution",
  "/documents",
  "/terms",
  "/privacy",
  "/sponsors",
  "/tenders",
  "/surfers",
  "/judges",
  "/faq",
  "/sign-in",
  "/sign-up",
  "/ranking",
  "/rankings/[slug]",
  "/enter",
  "/my-waves",
  "/profile",
  "/verify",
] as const;

/** /judge and /pt/judge are the public email door. Child routes stay signed-in. */
export function isJudgeDoorRequest(pathname: string | null | undefined): boolean {
  const raw = (pathname ?? "").split("?")[0] || "";
  if (!raw) return false;
  return barePath(raw) === "/judge";
}

export function barePath(path: string): string {
  if (path === "/pt") return "/";
  if (path.startsWith("/pt/")) return path.slice(3) || "/";
  return path;
}

export function isPtPath(path: string): boolean {
  return path === "/pt" || path.startsWith("/pt/");
}

/**
 * Cookie that remembers the language for the rest of the visit.
 * The name stays `gsr-locale` so the switcher and existing sessions keep working.
 * One year, SameSite=Lax. Not HttpOnly: the switcher reads it in the browser.
 */
export const LOCALE_COOKIE = "gsr-locale";
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export function localeCookieOptions(): { path: string; sameSite: "lax"; maxAge: number } {
  return { path: "/", sameSite: "lax", maxAge: LOCALE_MAX_AGE };
}

/** Set-Cookie header for responses that are not a NextResponse. */
export function localeSetCookie(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_MAX_AGE}; SameSite=Lax`;
}

/**
 * /pt prefixes that have no Portuguese page. The visit is still Portuguese:
 * the cookie is set to pt and the browser is sent to the English URL.
 */
export const BARE_AFTER_PT = ["/lineup", "/waves", "/calendar", "/hashboards"] as const;

/**
 * Bodies with no Portuguese copy. A pt cookie still stands for the rest of the
 * visit, but this screen is English from the header through the footer.
 * `/waves` and `/waves/:id` are not in this list: those pages already have
 * Portuguese copy. The story card does not. The verdict receipt has a /pt page.
 * Invite stays here: "I agree to the Terms of Use" has no Portuguese version,
 * so the whole invite screen stays English.
 */
export const EN_ONLY_BODIES = [
  "/account/defense",
  "/admin",
  "/audit",
  "/board",
  "/calendar",
  "/escrow",
  "/eye",
  "/hashboards",
  "/invite",
  "/purse",
  "/t",
  "/verdict",
  "/waves/:id/share",
] as const;

/** /waves/:id/receipt has a Portuguese page. The rest of /waves does not. */
export function isVerdictReceiptPath(pathname: string): boolean {
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  return /^\/waves\/[^/]+\/receipt$/.test(bare);
}

/** Receipt link. Portuguese visits open /pt/waves/:id/receipt directly. */
export function receiptHref(entryId: string, locale: Locale): string {
  const bare = `/waves/${entryId}/receipt`;
  return locale === "pt" ? `/pt${bare}` : bare;
}

/** True when this URL's body has no Portuguese copy, including nested admin and board pages. */
export function englishOnlyBody(pathname: string): boolean {
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  return EN_ONLY_BODIES.some((pattern) => {
    if (pattern.includes("/:")) {
      const expression = `^${pattern.replace(/:[^/]+/g, "[^/]+")}$`;
      return new RegExp(expression).test(bare);
    }
    return bare === pattern || bare.startsWith(`${pattern}/`);
  });
}

/**
 * Guardian consent, deletion, and management links carry their language in the URL.
 * A pt cookie does not move them, and an English link does not clear that cookie.
 */
export function guardianLinkPath(pathname: string): boolean {
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  return (
    bare === "/guardian/accept" ||
    bare.startsWith("/guardian/accept/") ||
    bare === "/guardian/delete" ||
    bare.startsWith("/guardian/delete/") ||
    bare === "/guardian/manage" ||
    bare.startsWith("/guardian/manage/")
  );
}

/** True when this English path has a /pt page, including the guardian waiting screen. */
export function hasPortuguesePage(pathname: string): boolean {
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  if (isVerdictReceiptPath(bare)) return true;
  if ((LOCALE_PATHS as readonly string[]).includes(bare)) return true;
  if (bare.startsWith("/athlete/")) return true;
  if (bare.startsWith("/rankings/")) return true;
  return bare === "/guardian" || bare.startsWith("/guardian/");
}

/** Portuguese URL for a path that has one. Null when the screen has no /pt page. */
export function ptEquivalent(pathname: string): string | null {
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  if (!hasPortuguesePage(bare)) return null;
  return bare === "/" ? "/pt" : `/pt${bare}`;
}

/** /pt/judge and /pt/judge/ballot become /judge and /judge/ballot. Other /pt paths stay. */
export function bareAfterPtPrefix(pathname: string): string | null {
  if (!isPtPath(pathname)) return null;
  const bare = barePath((pathname.split("?")[0] || "/").split("#")[0] || "/");
  // The receipt is a real /pt page even though the rest of /waves is not.
  if (isVerdictReceiptPath(bare)) return null;
  for (const root of BARE_AFTER_PT) {
    if (bare === root || bare.startsWith(`${root}/`)) return bare;
  }
  return null;
}

/** Pages and app routes. Static files, Next internals, and APIs do not choose a language. */
export function localeDocument(pathname: string): boolean {
  if (pathname.startsWith("/_next")) return false;
  if (pathname.startsWith("/api")) return false;
  if (pathname.startsWith("/eye/media") || pathname.startsWith("/judge/media") || pathname.startsWith("/media/")) return false;
  if (/\.[a-z0-9]+$/i.test(pathname)) return false;
  return true;
}

export type VisitLocale = {
  locale: Locale;
  /** Write this value when the cookie is missing or the URL chose the other language. */
  setCookie: Locale | null;
  /** 307 target, including the query string. Null stays on this URL. */
  redirectTo: string | null;
};

/**
 * One language for the visit.
 * No cookie: Accept-Language pt (and pt-*) chooses Portuguese, otherwise English, and the cookie is set.
 * A /pt URL sets pt. The language switcher is what sets en on an English URL.
 * A pt cookie on an English URL that has a /pt page redirects there.
 * Screens with no Portuguese page, and guardian token links, are not redirected.
 */
export function chooseVisitLocale(input: {
  pathname: string;
  search?: string;
  cookie?: string | null;
  acceptLanguage?: string | null;
  prefetch?: boolean;
}): VisitLocale {
  const search = input.search && input.search !== "?" ? (input.search.startsWith("?") ? input.search : `?${input.search}`) : "";
  const cookie = input.cookie === "pt" || input.cookie === "en" ? input.cookie : null;
  const prefetch = input.prefetch === true;
  const write = (locale: Locale): Locale | null => (prefetch || cookie === locale ? null : locale);
  const pathname = input.pathname.split("?")[0] || "/";

  const stripped = bareAfterPtPrefix(pathname);
  if (stripped) {
    return { locale: "pt", setCookie: write("pt"), redirectTo: `${stripped}${search}` };
  }

  if (isPtPath(pathname)) {
    return { locale: "pt", setCookie: write("pt"), redirectTo: null };
  }

  if (guardianLinkPath(pathname)) {
    return { locale: "en", setCookie: null, redirectTo: null };
  }

  if (englishOnlyBody(pathname)) {
    if (!cookie) {
      const visit: Locale = prefersPortuguese(input.acceptLanguage) ? "pt" : "en";
      return { locale: "en", setCookie: write(visit), redirectTo: null };
    }
    return { locale: "en", setCookie: null, redirectTo: null };
  }

  const twin = ptEquivalent(pathname);
  if (cookie === "pt" && twin) {
    return { locale: "pt", setCookie: null, redirectTo: `${twin}${search}` };
  }

  if (!cookie) {
    const locale: Locale = prefersPortuguese(input.acceptLanguage) ? "pt" : "en";
    if (locale === "pt" && twin) {
      return { locale: "pt", setCookie: write("pt"), redirectTo: `${twin}${search}` };
    }
    return { locale, setCookie: write(locale), redirectTo: null };
  }

  return { locale: cookie, setCookie: null, redirectTo: null };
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

/**
 * Path selects the locale. A /pt URL is Portuguese. An English URL that has a /pt page,
 * an English guardian token link, and a body with no Portuguese copy stay English.
 * Middleware sends a pt cookie off the public English URLs before the page renders.
 * Other screens (/judge, /lineup, /waves) keep the cookie, then Accept-Language.
 */
export function pathLocale(pathname: string, cookie: string | undefined, acceptLanguage?: string | null): Locale {
  if (isPtPath(pathname)) return "pt";
  if (englishOnlyBody(pathname)) return "en";
  if (guardianLinkPath(pathname)) return "en";
  if (isVerdictReceiptPath(pathname)) return "en";
  if ((LOCALE_PATHS as readonly string[]).includes(pathname) || pathname === "/guardian" || pathname.startsWith("/athlete/") || pathname.startsWith("/rankings/")) return "en";
  if (cookie === "pt") return "pt";
  if (cookie === "en") return "en";
  return prefersPortuguese(acceptLanguage) ? "pt" : "en";
}

export function toLocale(path: string, locale: Locale): string {
  const bare = barePath(path);
  const target = (LOCALE_PATHS as readonly string[]).includes(bare) ? bare : "/";
  if (locale === "en") return target;
  return target === "/" ? "/pt" : `/pt${target}`;
}

/** Prefetch must not write the locale cookie. A real navigation may. */
export function isPrefetchRequest(headers: { get(name: string): string | null }): boolean {
  if (headers.get("next-router-prefetch")) return true;
  if (headers.get("purpose")?.toLowerCase() === "prefetch") return true;
  if ((headers.get("sec-purpose") ?? "").toLowerCase().includes("prefetch")) return true;
  return false;
}

/** The language switcher writes the cookie only from its own POST, never from a prefetch. */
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

/** /pt/judge, /pt/practice and /pt/league render the English route in Portuguese. The URL stays. */
export function portugueseJudgeRewrite(pathname: string): string | null {
  if (pathname === "/pt/judge" || pathname.startsWith("/pt/judge/")) return pathname.slice(3);
  if (pathname === "/pt/practice" || pathname.startsWith("/pt/practice/")) return pathname.slice(3);
  if (pathname === "/pt/league" || pathname.startsWith("/pt/league/")) return pathname.slice(3);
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
    bare === "/guardian" ||
    bare.startsWith("/guardian/") ||
    bare.startsWith("/athlete/") ||
    bare.startsWith("/rankings/") ||
    isVerdictReceiptPath(bare) ||
    (LOCALE_PATHS as readonly string[]).includes(bare);
  if (!moves) return path;
  const next = bare === "/" ? "/pt" : `/pt${bare}`;
  return `${next}${search}`;
}

/** Stay on the same screen, including the query string. Public pages move between / and /pt. */
export function localeSwitchTarget(current: string, locale: Locale): string {
  const url = new URL(current, "https://gsr.surf");
  const bare = barePath(url.pathname);
  if (isVerdictReceiptPath(bare)) {
    const next = locale === "en" ? bare : `/pt${bare}`;
    return `${next}${url.search}`;
  }
  const moves =
    (LOCALE_PATHS as readonly string[]).includes(bare) ||
    bare.startsWith("/athlete/") ||
    bare.startsWith("/rankings/") ||
    bare === "/guardian" ||
    bare.startsWith("/guardian/");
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
  // Keep a #anchor ("/#rankings", item 8) on the Portuguese twin.
  const hashAt = path.indexOf("#");
  const hash = hashAt >= 0 ? path.slice(hashAt) : "";
  const bare = barePath(hashAt >= 0 ? path.slice(0, hashAt) : path);
  if (isVerdictReceiptPath(bare)) return `/pt${bare}${hash}`;
  if (bare.startsWith("/rankings/")) return `/pt${bare}${hash}`;
  if (!(LOCALE_PATHS as readonly string[]).includes(bare)) return path;
  return toLocale(bare, "pt") + hash;
}
