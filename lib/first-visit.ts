/** Set on the first paint of the leaderboard intro. Closed or not, the banner does not return. */
export const FIRST_VISIT_COOKIE = "gsr_seen_league_intro";

export function firstVisitSeen(value: string | undefined | null): boolean {
  return value === "1";
}

export function firstVisitCookieWrite(): string {
  return `${FIRST_VISIT_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax`;
}
