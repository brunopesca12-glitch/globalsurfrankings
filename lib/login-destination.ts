import { judgeHomeRedirect } from "@/lib/judge-home-redirect";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export const JUDGE_BALLOT_PATH = "/judge/ballot";

/**
 * After sign-in, bare /judge only redirects to the ballot screen, and the server
 * action renders both pages before it answers. Go straight to /judge/ballot.
 * A suspended or closed account keeps /judge, which is the page that explains why.
 * Any other requested path stays put.
 */
export function directJudgePath(
  requested: string,
  user: { suspendedAt: Date | null; bannedAt: Date | null } | null,
): string {
  const pathname = requested.split("?")[0] ?? requested;
  if (pathname !== "/judge") return requested;
  if (!user || user.suspendedAt || user.bannedAt) return requested;
  return JUDGE_BALLOT_PATH;
}

/** The URL the browser lands on. The Portuguese ballot is the real URL /pt/judge/ballot. */
export function landingPath(path: string, locale: Locale): string {
  if (path === JUDGE_BALLOT_PATH) return judgeHomeRedirect(locale);
  return keepPtPath(path, locale);
}
