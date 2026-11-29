import { NextResponse } from "next/server";
import { isPrefetchRequest, localeSwitchTarget, shouldSetLocaleCookie, type Locale } from "@/lib/locale-path";

function safeNext(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}

/** The only writer of the gsr-locale cookie. Navigation and prefetch do not come here. */
export async function POST(request: Request) {
  if (!shouldSetLocaleCookie({ method: request.method, prefetch: isPrefetchRequest(request.headers) })) {
    return new NextResponse(null, { status: 405 });
  }
  const form = await request.formData();
  const locale: Locale = form.get("locale") === "pt" ? "pt" : "en";
  const target = localeSwitchTarget(safeNext(String(form.get("next") ?? "/")), locale);
  const response = NextResponse.redirect(new URL(target, request.url), 303);
  response.cookies.set("gsr-locale", locale, { path: "/", sameSite: "lax" });
  return response;
}
