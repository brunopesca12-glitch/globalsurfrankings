import { siteGateResponse } from "@/lib/site-gate";

/**
 * Unknown URLs stay off the app shell. Without the visitor password this is
 * only the plain 401. With the password, the response is a short 404.
 */
export function missedPage(request: Request): Response {
  const pt = request.headers.get("x-gsr-locale") === "pt";
  const title = pt ? "Fora do ranking" : "Off the board";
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

export async function gatedMissedPage(request: Request): Promise<Response> {
  const denied = siteGateResponse(request.headers.get("authorization"));
  if (denied) return denied;
  return missedPage(request);
}
