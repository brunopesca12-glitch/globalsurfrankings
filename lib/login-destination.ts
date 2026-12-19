import { intentSuffix } from "@/lib/desktop-ux";
import { judgeHomeRedirect, judgeWelcomeRedirect } from "@/lib/judge-home-redirect";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export const JUDGE_BALLOT_PATH = "/judge/ballot";
export const JUDGE_WELCOME_PATH = "/judge/welcome";
export const ENTER_NO_WAVES_NOTICE = "no-waves";
export const ENTER_NO_WAVES_PATH = `/enter?notice=${ENTER_NO_WAVES_NOTICE}`;

/** A brand-new surfer lands on My Waves, with this notice, instead of the ballot. */
export const SIGNUP_WELCOME = "1";
export const SIGNUP_WELCOME_PATH = `/my-waves?welcome=${SIGNUP_WELCOME}`;

/**
 * Strip a trailing slash and an optional /pt prefix so /pt/enter and /enter
 * are compared the same way. Query strings stay out of the comparison.
 */
export function authPathname(path: string): string {
  const raw = (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/";
  return raw.replace(/^\/pt(?=\/|$)/, "") || "/";
}

/**
 * The judging rule applies only when the callback is the generic /judge screen
 * (including /pt/judge). An empty callback is a plain sign-in and lands on Home.
 * An explicit path such as /enter, /pt/enter, or /ranking is respected as-is.
 */
export function isGenericAuthPath(requested: string): boolean {
  if (!requested.trim()) return false;
  const path = authPathname(requested);
  return path === "/judge";
}

/**
 * After sign-in or sign-up, with no explicit callback: Home.
 * Practice opens only when a non-admin judge actually enters /judge for the
 * first time. An ADMIN is never sent to /practice. A guardian account still
 * goes to /guardian. An explicit callback is left alone. This function does not draw.
 */
export function postAuthPath(input: {
  accountStatus: string;
  requested: string;
  hasEligibleWave: boolean;
  /** A judge who has not finished the one practice wave. */
  firstVisit?: boolean;
  role?: string;
}): string {
  if (input.accountStatus === "PENDING_GUARDIAN") return "/guardian";
  if (!input.requested.trim()) return "/";
  if (!isGenericAuthPath(input.requested)) return input.requested;
  const intent = intentSuffix(input.requested);
  if (input.firstVisit && input.role !== "ADMIN") return `/practice${intent}`;
  return `/judge${intent}`;
}

/**
 * After sign-in, bare /judge only redirects to the ballot screen, and the server
 * action renders both pages before it answers. Go straight to /judge/ballot.
 * /judge/ballot itself sends a suspended or closed account to /judge, which is
 * the page that already explains why. Any other requested path stays put.
 */
export function directJudgePath(requested: string): string {
  const pathname = requested.split("?")[0] ?? requested;
  if (pathname !== "/judge") return requested;
  return JUDGE_BALLOT_PATH;
}

/** The URL the browser lands on. The Portuguese ballot is the real URL /pt/judge/ballot. */
export function landingPath(path: string, locale: Locale): string {
  const pathname = path.split("?")[0] ?? path;
  const search = path.includes("?") ? path.slice(path.indexOf("?")) : "";
  if (pathname === JUDGE_BALLOT_PATH) return judgeHomeRedirect(locale);
  if (pathname === JUDGE_WELCOME_PATH) return judgeWelcomeRedirect(locale);
  if (pathname === "/judge" || pathname === "/practice" || pathname === "/league") {
    return locale === "pt" ? `/pt${pathname}${search}` : `${pathname}${search}`;
  }
  return keepPtPath(path, locale);
}
