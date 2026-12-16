/**
 * Staging-only view (Kai 07/12 09:58): /rankings may list preseason placements so testers can
 * watch ranked results before Season One opens (season index 0). OFF unless GSR_STAGING_RANKING_SEASON_ZERO is "1",
 * and always OFF on a Vercel production deployment, whatever the env says. With the flag off
 * the official table is unchanged: preseason never counts (E-03, lib/seasons.ts).
 */
export const RANKING_PRESEASON_FLAG = "GSR_STAGING_RANKING_SEASON_ZERO";
export const PRESEASON_STAGING_LABEL_EN = "Preseason · staging";
export const PRESEASON_STAGING_LABEL_PT = "Pré-temporada · staging";

export function preseasonStagingLabel(locale: "en" | "pt"): string {
  return locale === "pt" ? PRESEASON_STAGING_LABEL_PT : PRESEASON_STAGING_LABEL_EN;
}

export function showPreseasonRanking(env: { [key: string]: string | undefined } = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env[RANKING_PRESEASON_FLAG] === "1";
}
