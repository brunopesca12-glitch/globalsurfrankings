import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_COOLDOWN_MS,
  displayNameChangeAllowed,
  displayNameCooldownMessage,
  displayNameUnlockAt,
} from "@/lib/display-name";

describe("display name cooldown", () => {
  const changedAt = new Date("2026-11-19T15:00:00.000Z");

  it("lets a null timestamp change immediately", () => {
    expect(displayNameChangeAllowed(null, changedAt)).toBe(true);
    expect(displayNameChangeAllowed(undefined, changedAt)).toBe(true);
  });

  it("blocks a change inside the 30-day window and names the unlock date", () => {
    const during = new Date(changedAt.getTime() + DISPLAY_NAME_COOLDOWN_MS - 1);
    expect(displayNameChangeAllowed(changedAt, during)).toBe(false);
    const unlock = displayNameUnlockAt(changedAt);
    expect(displayNameCooldownMessage(unlock, "en")).toContain("once every 30 days");
    expect(displayNameCooldownMessage(unlock, "en")).toContain("19 December 2026");
    expect(displayNameCooldownMessage(unlock, "pt")).toContain("30 dias");
    expect(displayNameCooldownMessage(unlock, "pt")).toContain("19 de dezembro de 2026");
  });

  it("allows a change once 30 days have passed", () => {
    const after = new Date(changedAt.getTime() + DISPLAY_NAME_COOLDOWN_MS);
    expect(displayNameChangeAllowed(changedAt, after)).toBe(true);
  });
});
