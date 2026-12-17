import { placementPoints } from "@/lib/points";
import { scoresOnOfficialTable, SEASON_ONE } from "@/lib/seasons";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usdCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(cents: number): string {
  if (cents % 100 === 0) return usd.format(cents / 100).replace("$", "US$ ");
  return usdCents.format(cents / 100).replace("$", "US$ ");
}

export function formatUsdAmount(amount: number): string {
  return formatUsd(Math.round(amount * 100));
}

export function formatPoints(points: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: Number.isInteger(points) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(points);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  const name = MONTHS[Number(month) - 1];
  if (!name) return iso;
  return `${name} ${Number(day)}, ${year}`;
}

export function sexLabel(sex: "M" | "W", locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return sex === "M" ? "Masculino" : "Feminino";
  return sex === "M" ? "Men" : "Women";
}

export function verificationLabel(tier: "VERIFIED" | "VERIFIED_PRO", locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return tier === "VERIFIED_PRO" ? "Verificado Pro" : "Verificado";
  return tier === "VERIFIED_PRO" ? "Verified Pro" : "Verified";
}

/** The badge is shown only after a real verification check is recorded. The tier alone is not enough. */
export function verificationBadge(input: {
  tier: "VERIFIED" | "VERIFIED_PRO";
  verifiedAt: Date | null;
  locale?: "en" | "pt";
}): string | null {
  if (!input.verifiedAt) return null;
  return verificationLabel(input.tier, input.locale ?? "en");
}

export function environmentLabel(environment: "OCEAN" | "POOL", locale: "en" | "pt" = "en"): string {
  if (locale === "pt") return environment === "OCEAN" ? "Oceano" : "Piscina";
  return environment === "OCEAN" ? "Ocean" : "Pool";
}

/** A place number is shown only after the wave has points. Zero points, or no place yet, is still waiting. */
export function shownPlace(input: { place: number | null; points: number }, locale: "en" | "pt" = "en"): string {
  if (input.place == null || input.points <= 0) return locale === "pt" ? "À espera do veredito" : "Awaiting verdict";
  if (locale === "pt") return `${input.place}º`;
  return ordinal(input.place);
}

/** Demo and preseason rows can be marked placed and still score 0. Those show no position. */
export function publishedWavePoints(entry: {
  createdAt: Date;
  status: string;
  holdReason?: string | null;
  weeklyPlace?: number | null;
  voidedAt?: Date | null;
  placement: { place: number } | null;
}): number {
  if (entry.voidedAt) return 0;
  if (!entry.placement || entry.status !== "PLACED" || entry.holdReason === "QUORUM") return 0;
  if (!scoresOnOfficialTable({ vintage: SEASON_ONE.vintage, countsForRanking: true, createdAt: entry.createdAt })) {
    return 0;
  }
  const place = entry.weeklyPlace ?? entry.placement.place;
  return placementPoints(place, place);
}

export function ordinal(place: number): string {
  const mod100 = place % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? "th"
      : place % 10 === 1
        ? "st"
        : place % 10 === 2
          ? "nd"
          : place % 10 === 3
            ? "rd"
            : "th";
  return `${place}${suffix}`;
}
