import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { entryVintage, preseasonEntryAllowed, preseasonSwitchOn } from "@/lib/seasons";

const december = "2026-12-15";
const seasonOne = "2027-01-15";

describe("December invite switch", () => {
  it("stays off unless the variable is exactly true, and December entry stays open", () => {
    for (const enabled of [undefined, "", "1", "TRUE", "yes", "false"]) {
      const env = { GSR_PRESEASON_ENABLED: enabled, GSR_PRESEASON_INVITES: "" };
      expect(preseasonSwitchOn(env)).toBe(false);
      expect(preseasonEntryAllowed(december, "anyone@gsr.surf", env)).toBe(true);
      expect(entryVintage(december)).toBe(2026);
    }
    expect(preseasonEntryAllowed(december, "anyone@gsr.surf", {})).toBe(true);
  });

  it("lets only listed emails enter when the switch is on", () => {
    const env = {
      GSR_PRESEASON_ENABLED: "true",
      GSR_PRESEASON_INVITES: "kai@gsr.surf, ana@gsr.surf",
    };
    expect(preseasonEntryAllowed(december, "kai@gsr.surf", env)).toBe(true);
    expect(preseasonEntryAllowed(december, "other@gsr.surf", env)).toBe(false);
  });

  it("lets nobody enter when the switch is on and the list is empty", () => {
    const env = { GSR_PRESEASON_ENABLED: " true ", GSR_PRESEASON_INVITES: " , , " };
    expect(preseasonSwitchOn(env)).toBe(true);
    expect(preseasonEntryAllowed(december, "kai@gsr.surf", env)).toBe(false);
    expect(preseasonEntryAllowed(december, "", env)).toBe(false);
  });

  it("matches an email written with capitals and spaces", () => {
    const env = {
      GSR_PRESEASON_ENABLED: "true",
      GSR_PRESEASON_INVITES: "  Kai@GSR.surf , Ana@gsr.surf ",
    };
    expect(preseasonEntryAllowed(december, "kai@gsr.surf", env)).toBe(true);
    expect(preseasonEntryAllowed(december, "  KAI@gsr.surf  ", env)).toBe(true);
  });

  it("does not consult the list outside December", () => {
    const env = { GSR_PRESEASON_ENABLED: "true", GSR_PRESEASON_INVITES: "" };
    expect(preseasonEntryAllowed(seasonOne, "other@gsr.surf", env)).toBe(true);
    expect(entryVintage(seasonOne)).toBe(2027);
  });

  it("checks the gate before a December wave is filed", () => {
    const source = readFileSync("app/actions/entry.ts", "utf8");
    expect(source).toContain("preseasonEntryAllowed(seasonDay, session.user.email ?? \"\")");
    expect(source.indexOf("preseasonEntryAllowed")).toBeLessThan(source.indexOf("entryVintage(seasonDay)"));
  });
});
