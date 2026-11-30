import { siteGateResponse } from "@/lib/site-gate";

export const dynamic = "force-dynamic";

/**
 * Unknown URLs land here instead of the app shell. A normalized cron path can
 * skip the middleware and still miss the real route, which used to render the
 * full not-found page. Without the visitor password this is only the plain
 * 401. With the password, the response is a short 404 and not the app shell.
 */
function missedPage(request: Request): Response {
  const pt = request.headers.get("x-gsr-locale") === "pt";
  const title = pt ? "Fora do quadro" : "Off the board";
  const sentence = pt ? "Essa página não está no circuito." : "That page is not on the circuit.";
  const home = pt ? "/pt" : "/";
  const back = pt ? "Voltar" : "Back";
  const html = `<!doctype html><html lang="${pt ? "pt-BR" : "en"}"><body><h1>${title}</h1><p>${sentence}</p><a href="${home}">${back}</a></body></html>`;
  return new Response(html, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

async function respond(request: Request): Promise<Response> {
  const denied = siteGateResponse(request.headers.get("authorization"));
  if (denied) return denied;
  return missedPage(request);
}

export const GET = respond;
export const HEAD = respond;
export const POST = respond;
export const PUT = respond;
export const PATCH = respond;
export const DELETE = respond;
export const OPTIONS = respond;
