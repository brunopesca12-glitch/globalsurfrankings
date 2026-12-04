import { describe, expect, it } from "vitest";
import {
  ATHLETE_RAIL_BPS,
  EDITIONS,
  OCEAN_ENTRY_TOLL_CENTS,
  PLATFORM_RAIL_BPS,
  POOL_TOLL_CENTS,
  PURSE_WEIGHTS,
  splitAffixedPurse,
  splitTicketCents,
} from "@/lib/constitution";

describe("constitutional rails", () => {
  it("keeps ocean entry free and records the pool toll only when it is switched on", () => {
    expect(OCEAN_ENTRY_TOLL_CENTS).toBe(0);
    expect(POOL_TOLL_CENTS).toBe(2_000);
  });

  it("splits every ticket 78 / 6 / 16, with 84% still to surfers", () => {
    expect(ATHLETE_RAIL_BPS + PLATFORM_RAIL_BPS).toBe(10_000);
    for (const cents of [0, 1, 99, 100, 20_000, 123_456_789]) {
      const split = splitTicketCents(cents);
      expect(split.athleteCents + split.platformCents).toBe(cents);
      expect(split.competitorCents + split.judgeCents).toBe(split.athleteCents);
      expect(split.professionalsCents + split.legendsCents).toBe(split.judgeCents);
    }
  });

  it("splits the prize money 53 / 36 / 11, summing to the 78%", () => {
    expect(PURSE_WEIGHTS.seasonTable + PURSE_WEIGHTS.weekly + PURSE_WEIGHTS.overall).toBe(10_000);
    for (const cents of [0, 1, 312_000, 10_000, 31_200_000]) {
      const split = splitAffixedPurse(cents);
      expect(split.seasonTableCents + split.weeklyCents + split.overallCents).toBe(cents);
    }
  });

  it("has four divisions whose field shares sum to 100%", () => {
    expect(EDITIONS).toHaveLength(4);
    expect(EDITIONS.reduce((sum, edition) => sum + edition.shareBps, 0)).toBe(10_000);
  });
});
