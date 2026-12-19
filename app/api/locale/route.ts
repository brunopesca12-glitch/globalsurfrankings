import { NextResponse } from "next/server";
import { isPrefetchRequest, LOCALE_COOKIE, localeCookieOptions, shouldSetLocaleCookie } from "@/lib/locale-path";

function safeNext(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  if (value === "/pt") return "/";
  if (value.startsWith("/pt/")) return value.slice(3) || "/";
  return value;
}

/** Language switching is closed. Every visit stays in English. */
export async function POST(request: Request) {
  if (!shouldSetLocaleCookie({ method: request.method, prefetch: isPrefetchRequest(request.headers) })) {
    return new NextResponse(null, { status: 405 });
  }
  const form = await request.formData();
  const target = safeNext(String(form.get("next") ?? "/"));
  const response = NextResponse.redirect(new URL(target, request.url), 303);
  response.cookies.set(LOCALE_COOKIE, "en", localeCookieOptions());
  return response;
}
