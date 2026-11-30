/** Public paths a visitor can open without an account. */

/** English contact. The mailbox has to exist before launch. Portuguese later: parcerias@gsr.surf. */
export const PARTNER_EMAIL = "partners@gsr.surf";

/** Empty means the footer prints no operator line. Never a placeholder token. */
export function operatorName(env: NodeJS.ProcessEnv = process.env): string {
  return (env.GSR_OPERATOR_NAME ?? "").trim();
}

/** Off until partners@gsr.surf exists and the privacy notice can go out with the form. */
export function sponsorFormEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const flag = (env.NEXT_PUBLIC_SPONSOR_FORM_ENABLED ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "on";
}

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
/** Public week line. UTC week, with the São Paulo clock beside it. */
export const WEEK_PUBLIC = "Monday to Sunday, UTC (Sunday 21:00 to Sunday 20:59, São Paulo time)";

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
  "/pt",
  "/pt/about",
  "/pt/rules",
  "/pt/terms",
  "/pt/privacy",
  "/pt/sponsors",
  "/pt/surfers",
  "/pt/judges",
  "/pt/faq",
  "/pt/sign-in",
  "/pt/sign-up",
  "/pt/ranking",
  "/pt/enter",
] as const;

export function staticSitemapPaths(boardPaths: readonly string[]): string[] {
  return [...SITEMAP_PATHS, ...boardPaths];
}
