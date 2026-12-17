import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";
import { publicOrigin, safeCallback } from "@/lib/auth-redirect";
import { barePath, LOCALE_COOKIE, pathLocale, portugueseJudgeRewrite, signInHref } from "@/lib/locale-path";

const PROTECTED = ["/admin", "/profile", "/enter", "/my-waves", "/judge", "/practice"];

function needsAccount(pathname: string): boolean {
  const path = barePath(pathname);
  // /judge itself is the email door when signed out. Its children stay signed-in.
  if (path === "/judge") return false;
  return PROTECTED.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function withLocale(request: { headers: Headers; nextUrl: URL; cookies: { get: (name: string) => { value: string } | undefined } }) {
  const locale = pathLocale(
    request.nextUrl.pathname,
    request.cookies.get(LOCALE_COOKIE)?.value,
    request.headers.get("accept-language"),
  );
  const headers = new Headers(request.headers);
  headers.set("x-gsr-locale", locale);
  headers.set("x-gsr-pathname", request.nextUrl.pathname);
  const judgePath = portugueseJudgeRewrite(request.nextUrl.pathname);
  if (judgePath) {
    const url = new URL(request.nextUrl.href);
    url.pathname = judgePath;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  return NextResponse.next({ request: { headers } });
}

export const authConfig = {
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname, search } = request.nextUrl;
      if (!needsAccount(pathname)) return withLocale(request);
      if (auth?.user) return withLocale(request);
      const origin = publicOrigin({
        forwardedHost: request.headers.get("x-forwarded-host"),
        forwardedProto: request.headers.get("x-forwarded-proto"),
        host: request.headers.get("host"),
        fallbackOrigin: request.nextUrl.origin,
      });
      const url = new URL(
        signInHref({
          pathname,
          cookie: request.cookies.get(LOCALE_COOKIE)?.value,
          referer: request.headers.get("referer"),
          acceptLanguage: request.headers.get("accept-language"),
        }),
        origin,
      );
      url.searchParams.set("callbackUrl", safeCallback(`${pathname}${search}`, pathname));
      return NextResponse.redirect(url);
    },
    jwt({ token, user }) {
      if (user && "role" in user && user.role) {
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = token.role === "ADMIN" ? "ADMIN" : "ATHLETE";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
