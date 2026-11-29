/** Public paths a visitor can open without an account. */

export const SPONSOR_EMAIL = "sponsors@gsr.surf";

export const AUDIENCE_LINKS = [
  { href: "/sponsors", label: "Sponsors" },
  { href: "/surfers", label: "Surfers" },
  { href: "/judges", label: "Judges" },
  { href: "/faq", label: "FAQ" },
] as const;

const CIRCUIT_LINKS = [
  { href: "/lineup", label: "Lineup" },
  { href: "/videos", label: "Videos" },
  { href: "/calendar", label: "Calendar" },
  { href: "/ranking", label: "Rankings" },
  { href: "/hashboards", label: "Hashboards" },
  { href: "/about", label: "About" },
] as const;

export const HEADER_LINKS = [...CIRCUIT_LINKS, ...AUDIENCE_LINKS] as const;

export const FOOTER_LINKS = [
  ...AUDIENCE_LINKS,
  { href: "/about", label: "About" },
  { href: "/rules", label: "Rules" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
] as const;

/** Paths that do not depend on the database. Board paths are added beside these. */
export const SITEMAP_PATHS = [
  "/",
  "/about",
  "/rules",
  "/terms",
  "/privacy",
  "/calendar",
  "/ranking",
  "/videos",
  "/hashboards",
  "/sign-in",
  "/sign-up",
  "/sponsors",
  "/surfers",
  "/judges",
  "/faq",
] as const;

export function staticSitemapPaths(boardPaths: readonly string[]): string[] {
  return [...SITEMAP_PATHS, ...boardPaths];
}
