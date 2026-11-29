import { PRIVATE_NO_STORE } from "@/lib/judge-video";
import { minorVideoRefusalLog, minorVideoUnavailableMessage } from "@/lib/judge-access-log";

export function localeOfMediaRequest(request: Request): "en" | "pt" {
  if (request.headers.get("x-gsr-locale") === "pt") return "pt";
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)gsr-locale=pt(?:;|$)/.test(cookie) ? "pt" : "en";
}

/** Fail closed. The body is the sentence the judge can read. The log line is only an opaque ref. */
export function refuseMinorVideo(request: Request, entryId: string): Response {
  console.error(minorVideoRefusalLog(entryId));
  return new Response(minorVideoUnavailableMessage(localeOfMediaRequest(request)), {
    status: 503,
    headers: { ...PRIVATE_NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
  });
}
