/** Public paths a visitor can open without an account. */

/** Address shown on /sponsors. */
export const PARTNER_EMAIL = "partnerships@gsr.surf";

/** Empty means the footer prints no operator line. Never a placeholder token. */
export function operatorName(env: NodeJS.ProcessEnv = process.env): string {
  return (env.GSR_OPERATOR_NAME ?? "").trim();
}

/** Visible controller name. The env value wins; otherwise the page shows that the name is still open. */
export function controllerLabel(locale: "en" | "pt", env: NodeJS.ProcessEnv = process.env): string {
  const name = operatorName(env);
  if (name) return name;
  return locale === "pt"
    ? "[Nome do controlador a confirmar antes do lançamento]"
    : "[Controller name to be confirmed before launch]";
}

/** Kept so an old flag cannot turn a form back on. The sponsors page does not read it. */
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

export const HEADER_LINKS = [
  { href: "/ranking", label: "Rankings" },
  { href: "/league", label: "The league" },
  { href: "/judge", label: "Judge" },
] as const;

export const FOOTER_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/rules", label: "Rules" },
  { href: "/constitution", label: "Constitution" },
  { href: "/audit", label: "Public log" },
  { href: "/sponsors", label: "Sponsors" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
] as const;

/** Paths that do not depend on the database. Board paths are added beside these. */
/** Public week line. Submissions close Friday, judging closes Sunday, both UTC−03. */
export const WEEK_PUBLIC =
  "Submissions close on Friday at 23:59 UTC−03. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC−03.";

export const SITEMAP_PATHS = [
  "/",
  "/about",
  "/how-it-works",
  "/rules",
  "/terms",
  "/privacy",
  "/calendar",
  "/ranking",
  "/waves",
  "/hashboards",
  "/sign-in",
  "/sign-up",
  "/sponsors",
  "/surfers",
  "/judges",
  "/faq",
  "/league",
  "/constitution",
  "/pt",
  "/pt/about",
  "/pt/how-it-works",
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
