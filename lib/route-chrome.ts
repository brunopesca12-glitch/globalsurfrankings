import { barePath } from "@/lib/locale-path";

export type RouteChromeState = {
  /** Practice and the pairwise confirm screen. Footer stays off; Header stays on. */
  focus: boolean;
  athleteCard: boolean;
  judgeHome: boolean;
};

/** Path-derived chrome. Call with the live pathname so client navigations stay in sync. */
export function routeChrome(pathname: string): RouteChromeState {
  const path = (pathname.split("?")[0] || "/").trim() || "/";
  const bare = barePath(path);
  return {
    focus: bare === "/practice" || bare.startsWith("/judge/confirm"),
    athleteCard: /^\/athlete\/[^/]+$/.test(bare),
    judgeHome: bare === "/judge",
  };
}

export function mainChromeClass(state: RouteChromeState): string {
  return state.focus || state.athleteCard ? "" : "pb-16 md:pb-0";
}
