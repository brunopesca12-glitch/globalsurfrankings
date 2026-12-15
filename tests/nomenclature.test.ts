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

// Three-column nomenclature (Bruno 15/12 13:59, confirmed 14:08; PACOTE_DEV_PENDENTE.md lines 465-473).
describe("nomenclature table: three columns per modality", () => {
  it("covers the seven Season One modalities, in catalogue order", () => {
    expect(NOMENCLATURE.map((row) => row.slug)).toEqual(THEMES.map((theme) => theme.slug));
  });

  it("column 1, raw modality, for the platform buttons", () => {
    expect(NOMENCLATURE.map((row) => row.modality)).toEqual(["Tube", "Aerial", "Paddle-In", "Small-Wave", "Frontside", "Backside", "Pool"]);
    expect(modalityButtonLabel("wave-pool")).toBe("Pool");
  });

  it("column 2, the wave of the week (Big Wave and Wave Pool Ride as corrected by Bruno)", () => {
    expect(NOMENCLATURE.map((row) => row.week)).toEqual([
      "Tube of the Week",
      "Aerial of the Week",
      "Big Wave of the Week",
      "Small-Wave Ride of the Week",
      "Frontside Line of the Week",
      "Backside Line of the Week",
      "Wave Pool Ride of the Week",
    ]);
  });

  it("column 3, the title of the year; Frontside / Backside kept as the literal combined line of the package", () => {
    expect(NOMENCLATURE.map((row) => row.year)).toEqual([
      "Tube Rider of the Year",
      "Aerialist of the Year",
      "Paddle-In Champion of the Year",
      "Small-Wave Surfer of the Year",
      "Frontside / Backside Surfer of the Year",
      "Frontside / Backside Surfer of the Year",
      "Pool Rider of the Year",
    ]);
  });
});

describe("sponsor prefix and suffix, only when the sponsor exists", () => {
  it("column 2 starts with the Modality Sponsor", () => {
    expect(weekTitle("wave-pool")).toBe("Wave Pool Ride of the Week");
    expect(weekTitle("wave-pool", null)).toBe("Wave Pool Ride of the Week");
    expect(weekTitle("wave-pool", "  ")).toBe("Wave Pool Ride of the Week");
    expect(weekTitle("wave-pool", "ondara")).toBe("ondara Wave Pool Ride of the Week");
    expect(weekTitle("best-tube", "ondara")).toBe("ondara Tube of the Week");
  });

  it("column 3 ends with presented by [Leaderboard Sponsor]", () => {
    expect(annualTitle("best-aerial")).toBe("Aerialist of the Year");
    expect(annualTitle("best-aerial", "VALTORA")).toBe("Aerialist of the Year, presented by VALTORA");
    expect(overallAnnualTitle()).toBe("Global Surfer of the Year");
    expect(overallAnnualTitle("VALTORA")).toBe("Global Surfer of the Year, presented by VALTORA");
  });
});

describe("cover lines", () => {
  it("sets the long pool name on two lines, with or without the Modality Sponsor", () => {
    expect(coverLines("Wave Pool Ride of the Week")).toEqual({ line1: "Wave Pool Ride", line2: "of the Week" });
    expect(coverLines("ondara Wave Pool Ride of the Week")).toEqual({ line1: "ondara Wave Pool Ride", line2: "of the Week" });
  });

  it("keeps the shorter names on one line, and splits them only when a sponsor makes them long", () => {
    expect(coverLines("Tube of the Week")).toEqual({ line1: "Tube of the Week", line2: null });
    expect(coverLines("Big Wave of the Week")).toEqual({ line1: "Big Wave of the Week", line2: null });
    expect(coverLines("ondara Tube of the Week")).toEqual({ line1: "ondara Tube of the Week", line2: null });
    expect(coverLines("Small-Wave Ride of the Week")).toEqual({ line1: "Small-Wave Ride", line2: "of the Week" });
    expect(coverLines("Frontside Line of the Week")).toEqual({ line1: "Frontside Line", line2: "of the Week" });
  });
});

describe("WEEK n · SEASON yyyy of the wave", () => {
  it("counts the season weeks from the ISO week holding the season start (1–3 Jan 2027 = WEEK 1)", () => {
    expect(seasonWeekNumber(2026, 53, "2027-01-01")).toBe(1);
    expect(seasonWeekNumber(2027, 1, "2027-01-01")).toBe(2);
    expect(seasonWeekNumber(2027, 43, "2027-01-01")).toBe(44);
    expect(weekSeasonLine(1, 2027)).toBe("WEEK 1 · SEASON 2027");
  });

  it("the automatic envelope of a Pool Ride wave uses the column-2 name and the wave's own week and season, main context", () => {
    const spec = envelopeSpecForEntry({
      themeSlug: "wave-pool",
      isoYear: 2027,
      isoWeek: 1,
      seasonVintage: 2027,
      seasonStartsOn: new Date("2027-01-01T00:00:00.000Z"),
    });
    expect(spec).toEqual({ cover: { title: "Wave Pool Ride of the Week", week: 2, season: 2027 }, context: "main" });
  });
});
