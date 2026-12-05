import { judgeHomeRedirect } from "@/lib/judge-home-redirect";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export const JUDGE_BALLOT_PATH = "/judge/ballot";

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
  if (path === JUDGE_BALLOT_PATH) return judgeHomeRedirect(locale);
  return keepPtPath(path, locale);
}
