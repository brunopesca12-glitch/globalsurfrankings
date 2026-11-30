import NextAuth from "next-auth";
import type { NextFetchEvent, NextMiddleware, NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { pathFromUrlString, siteGateConfigured, siteGateResponse, skipsVisitorGate, stampGateRobots } from "@/lib/site-gate";

const auth = NextAuth(authConfig).auth as NextMiddleware;

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  const pathname = request.nextUrl.pathname;
  const rawPath = pathFromUrlString(request.url);
  if (!skipsVisitorGate(pathname, request.headers.get("x-vercel-signature"), request.headers.get("authorization"), rawPath)) {
    const gate = siteGateResponse(request.headers.get("authorization"));
    if (gate) return gate;
  }
  const continued = auth(request, event);
  if (!siteGateConfigured()) return continued;
  if (continued instanceof Promise) {
    return continued.then((response) => (response ? stampGateRobots(response) : response));
  }
  return continued ? stampGateRobots(continued) : continued;
}

/**
 * No exclusions. Favicon, `/_next/static`, and `/_next/image` used to skip
 * this file, so a missing icon rendered the app 404 (and its assets) with no
 * password. Basic auth is resent for same-origin assets after the challenge.
 * A cron route skips only when the raw path is exactly that route and the
 * request carries a valid CRON_SECRET bearer. The signed Blob callback is the
 * other skip. Both live in `skipsVisitorGate`.
 */
export const config = {
  matcher: ["/:path*"],
};
