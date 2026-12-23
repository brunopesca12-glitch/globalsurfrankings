import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import {
  NOMENCLATURE,
  annualTitle,
  coverLines,
  modalityButtonLabel,
  overallAnnualTitle,
  seasonWeekNumber,
  weekSeasonLine,
  weekTitle,
} from "@/lib/nomenclature";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";

describe("nomenclature table: three columns per modality", () => {
  it("covers the seventeen Season One modalities, in catalogue order", () => {
    expect(NOMENCLATURE.map((row) => row.slug)).toEqual(THEMES.map((theme) => theme.slug));
    expect(NOMENCLATURE).toHaveLength(17);
  });

  it("column 1, raw modality, for the platform buttons", () => {
    expect(NOMENCLATURE.map((row) => row.modality)).toEqual(THEMES.map((theme) => theme.name));
    expect(modalityButtonLabel("pool-tube")).toBe("Pool Tube");
  });

  it("column 2, the wave of the week", () => {
    expect(weekTitle("tube")).toBe("Tube of the Week");
    expect(weekTitle("pool-frontside-lines")).toBe("Pool Frontside Line of the Week");
    expect(weekTitle("big-wave-tow-in")).toBe("Big Tow-In Wave of the Week");
  });

  it("column 3, the title of the year", () => {
    expect(annualTitle("aerial")).toBe("Aerialist of the Year");
    expect(annualTitle("small-beach-break")).toBe("Small-Wave Surfer of the Year");
    expect(annualTitle("pool-aerial")).toBe("Pool Aerialist of the Year");
  });
});

describe("sponsor prefix and suffix, only when the sponsor exists", () => {
  it("column 2 starts with the Modality Sponsor", () => {
    expect(weekTitle("pool-tube")).toBe("Pool Tube of the Week");
    expect(weekTitle("pool-tube", "ondara")).toBe("ondara Pool Tube of the Week");
    expect(weekTitle("tube", "ondara")).toBe("ondara Tube of the Week");
  });

  it("column 3 ends with presented by [Leaderboard Sponsor]", () => {
    expect(annualTitle("aerial")).toBe("Aerialist of the Year");
    expect(annualTitle("aerial", "VALTORA")).toBe("Aerialist of the Year, presented by VALTORA");
    expect(overallAnnualTitle()).toBe("Global Surfer of the Year");
    expect(overallAnnualTitle("VALTORA")).toBe("Global Surfer of the Year, presented by VALTORA");
  });
});

describe("cover lines", () => {
  it("sets a long week name on two lines, with or without the Modality Sponsor", () => {
    expect(coverLines("Pool Frontside Line of the Week")).toEqual({ line1: "Pool Frontside Line", line2: "of the Week" });
    expect(coverLines("ondara Pool Frontside Line of the Week")).toEqual({ line1: "ondara Pool Frontside Line", line2: "of the Week" });
  });

  it("keeps the shorter names on one line", () => {
    expect(coverLines("Tube of the Week")).toEqual({ line1: "Tube of the Week", line2: null });
    expect(coverLines("Small-Wave Ride of the Week")).toEqual({ line1: "Small-Wave Ride", line2: "of the Week" });
    expect(coverLines("Frontside Line of the Week")).toEqual({ line1: "Frontside Line", line2: "of the Week" });
  });
});

describe("WEEK n · SEASON yyyy of the wave", () => {
  it("counts the season weeks from the ISO week holding the season start (1–3 Jan 2027 = WEEK 1)", () => {
    expect(seasonWeekNumber(2027, 1, "2027-01-01")).toBe(1);
    expect(seasonWeekNumber(2027, 2, "2027-01-01")).toBe(2);
    expect(seasonWeekNumber(2027, 43, "2027-01-01")).toBe(43);
    expect(weekSeasonLine(1, 2027)).toBe("WEEK 1 · SEASON 2027");
  });

  it("the automatic envelope of a Pool Tube wave uses the column-2 name and the wave's own week and season, main context", () => {
    const spec = envelopeSpecForEntry({
      themeSlug: "pool-tube",
      isoYear: 2027,
      isoWeek: 1,
      seasonVintage: 2027,
      seasonStartsOn: new Date("2027-01-01T00:00:00.000Z"),
    });
    expect(spec.cover).toEqual({ title: "Pool Tube of the Week", week: 1, season: 2027 });
    expect(spec.context).toBe("main");
    expect(spec.sponsors?.subRanking ?? null).toBeNull();
  });
});
