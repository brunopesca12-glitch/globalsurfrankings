import { judgeHomeRedirect, judgeWelcomeRedirect } from "@/lib/judge-home-redirect";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export const JUDGE_BALLOT_PATH = "/judge/ballot";
export const JUDGE_WELCOME_PATH = "/judge/welcome";
export const ENTER_NO_WAVES_NOTICE = "no-waves";
export const ENTER_NO_WAVES_PATH = `/enter?notice=${ENTER_NO_WAVES_NOTICE}`;

/** Default post-login/sign-up screens. A deep link such as /ranking stays put. */
const LANDING_PATHS = new Set(["/judge", JUDGE_WELCOME_PATH, JUDGE_BALLOT_PATH, "/enter"]);

/**
 * After sign-in or sign-up: if a wave is waiting, go to judging (welcome first
 * when the explanation has not been seen). /enter only when there is nothing
 * to judge, with the no-waves notice. A guardian account still goes to
 * /guardian. Any other requested path stays put.
 */
export function postAuthPath(input: {
  accountStatus: string;
  requested: string;
  openBallots: number;
  onboarded: boolean;
}): string {
  if (input.accountStatus === "PENDING_GUARDIAN") return "/guardian";
  const pathname = input.requested.split("?")[0] ?? input.requested;
  if (!LANDING_PATHS.has(pathname)) return input.requested;
  if (input.openBallots > 0) return input.onboarded ? JUDGE_BALLOT_PATH : JUDGE_WELCOME_PATH;
  return ENTER_NO_WAVES_PATH;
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
  if (pathname === JUDGE_BALLOT_PATH) return judgeHomeRedirect(locale);
  if (pathname === JUDGE_WELCOME_PATH) return judgeWelcomeRedirect(locale);
  return keepPtPath(path, locale);
}
