import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";
import {
  chooseVisitLocale,
  isPrefetchRequest,
  localeDocument,
  localeSetCookie,
  LOCALE_COOKIE,
} from "@/lib/locale-path";
import { canonicalSurfRedirect } from "@/lib/canonical-host";
import { canonicalRankingRedirect } from "@/lib/ranking-slug";
import { pathFromUrlString, siteGateConfigured, siteGateResponse, skipsVisitorGate, stampGateRobots } from "@/lib/site-gate";

const auth = NextAuth(authConfig).auth as NextMiddleware;

function finish(response: Response, setCookie: "en" | "pt" | null): Response {
  if (setCookie) response.headers.append("set-cookie", localeSetCookie(setCookie));
  return siteGateConfigured() ? stampGateRobots(response) : response;
}

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD") {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
    const target = canonicalSurfRedirect(host, request.nextUrl.pathname, request.nextUrl.search);
    if (target) return NextResponse.redirect(target, 301);
  }

  const pathname = request.nextUrl.pathname;
  const rawPath = pathFromUrlString(request.url);
  if (!skipsVisitorGate(pathname, request.headers.get("x-vercel-signature"), request.headers.get("authorization"), rawPath)) {
    const gate = siteGateResponse(request.headers.get("authorization"));
    if (gate) return gate;
  }

  if (method === "GET" || method === "HEAD") {
    const authAlias =
      pathname === "/signup" || pathname === "/pt/signup"
        ? "/sign-up"
        : pathname === "/login" || pathname === "/signin" || pathname === "/pt/login" || pathname === "/pt/signin"
          ? "/sign-in"
          : null;
    if (authAlias) {
      const url = request.nextUrl.clone();
      url.pathname = authAlias;
      return finish(NextResponse.redirect(url, 308), pathname.startsWith("/pt") ? "en" : null);
    }
  }

  if ((method === "GET" || method === "HEAD") && (pathname === "/pt" || pathname.startsWith("/pt/"))) {
    const dest = pathname === "/pt" ? "/" : pathname.slice(3) || "/";
    const url = request.nextUrl.clone();
    url.pathname = dest;
    return finish(NextResponse.redirect(url, 308), "en");
  }
  const rankingMatch = pathname.match(/^\/rankings\/([^/]+)$/);
  if ((method === "GET" || method === "HEAD") && rankingMatch) {
    const canonical = canonicalRankingRedirect(rankingMatch[1] ?? "");
    if (canonical) {
      const url = request.nextUrl.clone();
      url.pathname = `/rankings/${canonical}`;
      return finish(NextResponse.redirect(url, 308), "en");
    }
  }

  const choice = localeDocument(pathname)
    ? chooseVisitLocale({
        pathname,
        search: request.nextUrl.search,
        cookie: request.cookies.get(LOCALE_COOKIE)?.value,
        acceptLanguage: request.headers.get("accept-language"),
        prefetch: isPrefetchRequest(request.headers),
      })
    : null;

  if (choice?.redirectTo && (method === "GET" || method === "HEAD")) {
    const response = NextResponse.redirect(new URL(choice.redirectTo, request.url), 307);
    return finish(response, choice.setCookie);
  }

  const continued = auth(request, event);
  const setCookie = choice?.setCookie ?? null;
  if (!continued) return continued;
  if (continued instanceof Promise) {
    return continued.then((response) => (response ? finish(response, setCookie) : response));
  }
  return finish(continued, setCookie);
}

/**
 * No exclusions. Favicon, `/_next/static`, and `/_next/image` used to skip
 * this file, so a missing icon rendered the app 404 (and its assets) with no
 * password. Basic auth is resent for same-origin assets after the challenge.
 * A cron route, the desk hash backfill, or the envelope re-render skips only when the raw path is
 * exactly that route and the request carries a valid CRON_SECRET bearer. The
 * signed Blob callback is the other skip. Both live in `skipsVisitorGate`.
 */
export const config = {
  matcher: ["/:path*"],
};
