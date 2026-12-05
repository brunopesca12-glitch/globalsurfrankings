import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { saoPauloToday } from "@/lib/age";
import {
  BIG_WAVE_SLUG,
  BIG_WAVE_UNDERAGE_MESSAGE,
  bigWaveDecision,
  visibleModalities,
} from "@/lib/big-wave";
import { utcCalendarDay } from "@/lib/seasons";

const themes = [
  { slug: "best-tube" },
  { slug: BIG_WAVE_SLUG },
] as const;

describe("enter page 18+ gate uses the São Paulo submission day", () => {
  it("passes saoPauloToday into visibleModalities and does not import utcCalendarDay", () => {
    const src = readFileSync("app/enter/page.tsx", "utf8");
    expect(src).toContain("const today = saoPauloToday(now)");
    expect(src).toContain("visibleModalities(");
    expect(src).not.toContain("utcCalendarDay");
  });

  it("at 01:30 UTC on 6 Dec 2026, São Paulo is still 5 Dec, so an 18th birthday on 6 Dec is not yet 18", () => {
    // 2026-12-06T01:30Z = 2026-12-05 22:30 in America/Sao_Paulo (UTC−3).
    const now = new Date("2026-12-06T01:30:00.000Z");
    expect(utcCalendarDay(now)).toBe("2026-12-06");
    expect(saoPauloToday(now)).toBe("2026-12-05");

    const birthIso = "2008-12-06";
    expect(bigWaveDecision({ birthIso, onIso: utcCalendarDay(now), modality: BIG_WAVE_SLUG })).toEqual({
      ok: true,
    });
    expect(bigWaveDecision({ birthIso, onIso: saoPauloToday(now), modality: BIG_WAVE_SLUG })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(visibleModalities(themes, birthIso, saoPauloToday(now)).map((theme) => theme.slug)).toEqual([
      "best-tube",
    ]);
  });

  it("opens Biggest Paddle-In Wave once São Paulo reaches the birthday", () => {
    // 2026-12-06T03:30Z = 2026-12-06 00:30 in America/Sao_Paulo.
    const birthdayMorning = new Date("2026-12-06T03:30:00.000Z");
    expect(saoPauloToday(birthdayMorning)).toBe("2026-12-06");
    expect(
      bigWaveDecision({ birthIso: "2008-12-06", onIso: saoPauloToday(birthdayMorning), modality: BIG_WAVE_SLUG }),
    ).toEqual({ ok: true });
    expect(visibleModalities(themes, "2008-12-06", saoPauloToday(birthdayMorning)).map((theme) => theme.slug)).toEqual([
      "best-tube",
      BIG_WAVE_SLUG,
    ]);
  });
});
