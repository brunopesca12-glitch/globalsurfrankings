import { longDatePt } from "@/lib/i18n";
import { longDate, SEASON_ONE, SEASON_ONE_OPENS_AT } from "@/lib/seasons";
import type { Locale } from "@/lib/locale-path";

export function seasonStatus(now = new Date(), locale: Locale = "en") {
  const opens = SEASON_ONE_OPENS_AT.getTime();
  const open = now.getTime() >= opens;
  const days = open ? 0 : Math.ceil((opens - now.getTime()) / 86_400_000);
  const date = locale === "pt" ? longDatePt(SEASON_ONE.startsOn) : longDate(SEASON_ONE.startsOn);
  return { open, days, date };
}
