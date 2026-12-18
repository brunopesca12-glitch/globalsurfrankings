/**
 * Production apex → gsr.surf.
 * staging.gsr.surf, Vercel preview hosts, and localhost stay where they are.
 * The path and the query string are kept. The fragment never reaches the server.
 */

const APEX_HOSTS = new Set(["globalsurfrankings.com", "www.globalsurfrankings.com"]);

export function canonicalSurfRedirect(hostHeader: string | null | undefined, pathname: string, search = ""): string | null {
  const host = (hostHeader ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  const hostname = host.replace(/:\d+$/, "").replace(/\.$/, "");
  if (!APEX_HOSTS.has(hostname)) return null;
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const query = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  return `https://gsr.surf${path}${query}`;
}
