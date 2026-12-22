import { describe, expect, it } from "vitest";
import { ageOn, categoryForAge, parseDateOnly } from "@/lib/category";
import { THEMES, themesFor } from "@/lib/catalogue";
import { decideEntry, quotaMessage, themeIsOpen } from "@/lib/entry-rules";
import { isoWeek } from "@/lib/iso-week";
import { SEASON_ONE } from "@/lib/seasons";

const tube = THEMES.find((theme) => theme.slug === "tube")!;
const air = THEMES.find((theme) => theme.slug === "aerial")!;
const small = THEMES.find((theme) => theme.slug === "small-beach-break")!;
const pool = THEMES.find((theme) => theme.slug === "pool-tube")!;

const base = {
  environment: "OCEAN" as const,
  theme: tube,
  category: "OPEN" as const,
  existingWeeks: [] as { themeSlug: string; isoYear: number; isoWeek: number }[],
  isoYear: 2026,
  isoWeek: 39,
  today: "2026-09-22",
  videoUrl: "https://video.gsr.surf/demo/wave",
};

describe("catalogue", () => {
  it("gives Season One seventeen modalities, each open to both divisions", () => {
    expect(THEMES).toHaveLength(17);
    expect(new Set(THEMES.map((theme) => theme.slug)).size).toBe(17);
    expect(themesFor("OPEN")).toHaveLength(17);
    expect(themesFor("MASTERS_40")).toHaveLength(17);
    expect(themesFor("JUNIOR")).toHaveLength(0);
    expect(themesFor("MASTERS_50")).toHaveLength(17);
    expect(themesFor("U18").map((theme) => theme.slug)).not.toContain("big-wave-paddle-in");
  });

  it("dates Season One from 1 Jan 2027 to 31 Oct 2027", () => {
    expect(SEASON_ONE.startsOn).toBe("2027-01-01");
    expect(SEASON_ONE.endsOn).toBe("2027-10-31");
    expect(SEASON_ONE.ageAsOf).toBe("2027-10-31");
    expect(SEASON_ONE.name).toBe("Season One");
    expect(small.finaleOn).toBe("2027-10-31");
    expect(tube.finaleOn).toBe("2027-10-31");
    expect(air.finaleOn).toBe("2027-10-31");
    expect(air.proposedDate).toBe(false);
    expect(air.oceanOnly).toBe(true);
    expect(pool.poolOnly).toBe(true);
    expect(pool.finaleOn).toBe("2027-10-31");
  });
});

describe("category", () => {
  const asOf = parseDateOnly(SEASON_ONE.ageAsOf)!;

  it("assigns exclusive age bands", () => {
    expect(categoryForAge(18)).toBe("OPEN");
    expect(categoryForAge(19)).toBe("OPEN");
    expect(categoryForAge(39)).toBe("OPEN");
    expect(categoryForAge(40)).toBe("MASTERS_40");
    expect(categoryForAge(49)).toBe("MASTERS_40");
    // Item 9: the induced division for 50 is 50+.
    expect(categoryForAge(50)).toBe("MASTERS_50");
  });

  it("counts completed years on the season's age date", () => {
    expect(ageOn(new Date("2009-10-31T00:00:00.000Z"), asOf)).toBe(18);
    expect(ageOn(new Date("2009-11-01T00:00:00.000Z"), asOf)).toBe(17);
  });
});

describe("entry gate", () => {
  it("accepts a wave while judging ballots are still open", () => {
    expect(decideEntry(base).ok).toBe(true);
  });

  it("allows one wave per modality per ISO week, and Pool Ride uses the same cap", () => {
    expect(decideEntry(base)).toEqual({ ok: true, tollCents: 0 });
    const tubeWeek = [{ themeSlug: tube.slug, isoYear: 2026, isoWeek: 39 }];
    expect(decideEntry({ ...base, existingWeeks: tubeWeek })).toEqual({
      ok: false,
      code: "QUOTA",
      modalityName: "Tube",
    });
    expect(decideEntry({ ...base, theme: air, existingWeeks: tubeWeek })).toEqual({ ok: true, tollCents: 0 });
    // Bruno 08/12: a pool wave never enters Best Tube, so the environment refusal comes first.
    expect(decideEntry({ ...base, environment: "POOL", existingWeeks: tubeWeek })).toEqual({
      ok: false,
      code: "ENVIRONMENT",
    });
    expect(decideEntry({ ...base, theme: pool, environment: "POOL", existingWeeks: tubeWeek })).toEqual({
      ok: true,
      tollCents: 0,
    });
    expect(
      decideEntry({
        ...base,
        theme: pool,
        environment: "POOL",
        existingWeeks: [{ themeSlug: pool.slug, isoYear: 2026, isoWeek: 39 }],
      }),
    ).toEqual({ ok: false, code: "QUOTA", modalityName: pool.name });
    expect(quotaMessage("Tube")).toBe("You already entered a wave in Tube this week.");
    expect(decideEntry({ ...base, theme: pool, environment: "POOL", poolTollCents: 2_000 })).toEqual({ ok: true, tollCents: 2_000 });
  });

  it("refuses the wrong category, environment, closed theme, or video", () => {
    expect(decideEntry({ ...base, theme: small, category: "JUNIOR" as "OPEN" })).toEqual({ ok: false, code: "CATEGORY" });
    expect(decideEntry({ ...base, theme: air, environment: "POOL" })).toEqual({ ok: false, code: "ENVIRONMENT" });
    expect(decideEntry({ ...base, theme: pool, environment: "OCEAN" })).toEqual({ ok: false, code: "ENVIRONMENT" });
    expect(decideEntry({ ...base, theme: pool, environment: "POOL" })).toEqual({ ok: true, tollCents: 0 });
    expect(decideEntry({ ...base, theme: pool, environment: "POOL", poolTollCents: 2_000 })).toEqual({
      ok: true,
      tollCents: 2_000,
    });
    expect(decideEntry({ ...base, today: SEASON_ONE.endsOn })).toEqual({ ok: true, tollCents: 0 });
    expect(decideEntry({ ...base, today: "2027-11-01" })).toEqual({ ok: false, code: "THEME_CLOSED" });
    expect(decideEntry({ ...base, videoUrl: "nota-video" })).toEqual({ ok: false, code: "VIDEO" });
    expect(themeIsOpen("2027-09-30", "2027-09-30")).toBe(true);
  });
});

describe("iso week", () => {
  it("knows the 2027 boundary", () => {
    expect(isoWeek(new Date("2027-01-01T00:00:00.000Z"))).toEqual({ isoYear: 2026, isoWeek: 53 });
    expect(isoWeek(new Date("2027-01-04T12:00:00.000Z"))).toEqual({ isoYear: 2027, isoWeek: 1 });
  });
});
