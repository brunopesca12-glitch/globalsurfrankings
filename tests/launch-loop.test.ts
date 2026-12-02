import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUEST_DUELS, isCalibrationSlot, keyFromVotes } from "@/lib/calibration";
import { EYE_LEVELS, dailyStreak, eyeBadges, eyeLevel, eyeScore, weeklyStreak } from "@/lib/eye";
import { FILE_ONLY_MESSAGE, isSocialLink, rejectsPastedLink } from "@/lib/file-only";
import { decideFootage, parseFootageProbe } from "@/lib/footage";
import { VERDICT_FROM, sendVerdictEmail, verdictLetter } from "@/lib/mailer";
import { cronAuthorized, isSaoPauloMonday } from "@/lib/monday";
import { isBoardDropOpen } from "@/lib/season-clock";
import {
  captureWindow,
  countsTowardFounding,
  entryVintage,
  mondayCount,
  officialSeason,
  PRESEASON,
  SEASON_ONE,
  scoresOnOfficialTable,
  seasonOn,
  seasonWindow,
  utcCalendarDay,
} from "@/lib/seasons";
import { isoWeek } from "@/lib/iso-week";
import { saoPauloToday } from "@/lib/age";
import { skipsVisitorGate } from "@/lib/site-gate";

const PROBE = `
  creation_time   : 2026-12-15T14:22:01.000000Z
  com.apple.quicktime.model: iPhone 15
  com.apple.quicktime.location.ISO6709: +23.5500-046.6333+010.000/
`;

describe("preseason", () => {
  it("keeps preseason points off Season One", () => {
    expect(PRESEASON.startsOn).toBe("2026-12-01");
    expect(PRESEASON.endsOn).toBe("2026-12-31");
    expect(PRESEASON.ageAsOf).toBe("2026-12-31");
    expect(PRESEASON.countsForRanking).toBe(false);
    expect(countsTowardFounding({ vintage: 2026, countsForRanking: false })).toBe(false);
    expect(countsTowardFounding({ vintage: 2027, countsForRanking: true })).toBe(true);
    expect(countsTowardFounding({ vintage: 2028 })).toBe(true);
    expect(seasonWindow("2026-11-26")).toBe("before");
    expect(seasonWindow("2026-12-15")).toBe("preseason");
    expect(seasonWindow("2026-12-31")).toBe("preseason");
    expect(seasonWindow("2027-01-01")).toBe("season");
    expect(seasonWindow("2027-10-31")).toBe("season");
    expect(seasonWindow("2027-11-01")).toBe("season");
    expect(entryVintage("2026-12-15")).toBe(2026);
    expect(readFileSync("lib/judge-context.ts", "utf8")).toContain("entryVintage(saoPauloToday())");
    const copy = readFileSync("lib/i18n.ts", "utf8");
    expect(copy).toContain('noWavesNow: "No waves to judge right now."');
    expect(copy).toContain('noWavesNow: "Sem ondas para julgar agora."');
    expect(readFileSync("components/DuelStage.tsx", "utf8")).toContain("{t.noWavesNow}");
    expect(readFileSync("lib/entry-rules.ts", "utf8")).not.toContain("DUTY");
    expect(entryVintage("2026-11-26")).toBe(2027);
    expect(entryVintage("2027-06-01")).toBe(2027);
    expect(entryVintage("2027-11-15")).toBe(2028);
    expect(captureWindow("2026-12-15")).toEqual({ startsOn: "2026-12-01", endsOn: "2026-12-31" });
    expect(captureWindow("2026-11-26")).toEqual({ startsOn: "2026-11-01", endsOn: "2026-12-31" });
    expect(captureWindow("2027-06-01")).toEqual({ startsOn: SEASON_ONE.startsOn, endsOn: SEASON_ONE.endsOn });
    expect(captureWindow("2028-01-01")).toEqual({ startsOn: "2027-11-01", endsOn: "2028-10-31" });
    expect(officialSeason(2)).toMatchObject({
      name: "Season Two",
      vintage: 2028,
      startsOn: "2027-11-01",
      endsOn: "2028-10-31",
      ageAsOf: "2028-10-31",
    });
    expect(officialSeason(3).startsOn).toBe("2028-11-01");
    expect(mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)).toBe(43);
    expect(SEASON_ONE.galaLabel).toBe("the season ends 31 October 2027");
  });

  it("reads the season calendar day in UTC, not São Paulo", () => {
    const before = new Date("2026-12-31T23:59:59.999Z");
    const opens = new Date("2027-01-01T00:00:00.000Z");
    const stillSaoPauloYearEnd = new Date("2027-01-01T02:59:59.999Z");

    expect(utcCalendarDay(before)).toBe("2026-12-31");
    expect(seasonOn(utcCalendarDay(before))?.name).toBe("Preseason 2026");
    expect(entryVintage(utcCalendarDay(before))).toBe(2026);

    expect(utcCalendarDay(opens)).toBe("2027-01-01");
    expect(saoPauloToday(opens)).toBe("2026-12-31");
    expect(saoPauloToday(stillSaoPauloYearEnd)).toBe("2026-12-31");
    expect(seasonOn(utcCalendarDay(opens))?.name).toBe("Season One");
    expect(entryVintage(utcCalendarDay(opens))).toBe(2027);
    expect(entryVintage(utcCalendarDay(stillSaoPauloYearEnd))).toBe(2027);
  });

  it("does not let a 2026-W53 entry submitted before 2027-01-01 00:00 UTC score on Season One", () => {
    const early = new Date("2026-12-31T23:59:59.999Z");
    const opens = new Date("2027-01-01T00:00:00.000Z");
    const lastPartialDay = new Date("2027-01-03T23:59:59.999Z");

    expect(isoWeek(new Date("2026-12-28T00:00:00.000Z"))).toEqual({ isoYear: 2026, isoWeek: 53 });
    expect(isoWeek(early)).toEqual({ isoYear: 2026, isoWeek: 53 });
    expect(isoWeek(opens)).toEqual({ isoYear: 2026, isoWeek: 53 });
    expect(isoWeek(lastPartialDay)).toEqual({ isoYear: 2026, isoWeek: 53 });
    expect(isoWeek(new Date("2027-01-04T00:00:00.000Z"))).toEqual({ isoYear: 2027, isoWeek: 1 });

    expect(scoresOnOfficialTable({ vintage: 2027, countsForRanking: true, createdAt: early })).toBe(false);
    expect(scoresOnOfficialTable({ vintage: 2027, countsForRanking: true, createdAt: opens })).toBe(true);
    expect(scoresOnOfficialTable({ vintage: 2027, countsForRanking: true, createdAt: lastPartialDay })).toBe(true);
    expect(scoresOnOfficialTable({ vintage: 2026, countsForRanking: false, createdAt: early })).toBe(false);
  });
});

describe("calibration and eye", () => {
  it("puts a keyed duel in about one card of four", () => {
    expect(isCalibrationSlot(0)).toBe(false);
    expect(isCalibrationSlot(1)).toBe(false);
    expect(isCalibrationSlot(2)).toBe(false);
    expect(isCalibrationSlot(3)).toBe(true);
    expect(isCalibrationSlot(7)).toBe(true);
    expect(GUEST_DUELS).toBe(3);
  });

  it("locks a key when the pros agree", () => {
    expect(keyFromVotes(["LEFT"])).toBeNull();
    expect(keyFromVotes(["LEFT", "LEFT"])).toBe("LEFT");
    expect(keyFromVotes(["LEFT", "RIGHT"])).toBeNull();
    expect(keyFromVotes(["LEFT", "RIGHT", "RIGHT"])).toBe("RIGHT");
  });

  it("scores the eye from ranking error and calibration, with one flat-day freeze", () => {
    expect(eyeScore({ meanDeviation: 0, calibrationHits: 0, calibrations: 0 })).toBe(100);
    expect(eyeScore({ meanDeviation: 4, calibrationHits: 0, calibrations: 0 })).toBe(50);
    expect(eyeScore({ meanDeviation: null, calibrationHits: 2, calibrations: 3 })).toBe(67);
    expect(eyeScore({ meanDeviation: 4, calibrationHits: 8, calibrations: 10 })).toBe(62);
    expect(eyeLevel(0)).toBe("Shorebreak");
    expect(eyeLevel(40)).toBe("Lineup");
    expect(eyeLevel(62)).toBe("Channel");
    expect(eyeLevel(75)).toBe("Tower");
    expect(eyeLevel(90)).toBe("Golden Eye");
    expect([...EYE_LEVELS]).toEqual(["Shorebreak", "Lineup", "Channel", "Tower", "Golden Eye"]);

    const bridged = dailyStreak(["2026-11-23", "2026-11-25"], "2026-11-25");
    expect(bridged.freezes).toBe(1);
    expect(bridged.streak).toBe(3);
    expect(dailyStreak([], "2026-11-26")).toEqual({ streak: 0, freezes: 0 });
    expect(weeklyStreak(["2026-11-23", "2026-11-16"], "2026-11-26")).toBe(2);

    const badges = eyeBadges({
      duels: 1,
      calibrations: 10,
      calibrationHits: 9,
      dailyStreak: 7,
      freezes: 1,
      eye: 94,
      verdicts: 3,
    });
    expect(badges.map((badge) => badge.id)).toEqual(["first-light", "week-on", "flat-day", "sharp", "golden-eye"]);
  });
});

describe("footage and links", () => {
  it("reads a capture date and refuses a wave from outside the season", () => {
    const facts = parseFootageProbe(PROBE);
    expect(facts.device).toBe("iPhone 15");
    expect(facts.lat).toBeCloseTo(23.55);
    expect(facts.lng).toBeCloseTo(-46.6333);
    expect(decideFootage(facts, { startsOn: "2026-12-01", endsOn: "2026-12-31" })).toEqual({
      outcome: "inside",
      capturedOn: "2026-12-15",
    });
    expect(decideFootage(facts, { startsOn: "2027-01-01", endsOn: "2027-10-31" }).outcome).toBe("outside");
    expect(decideFootage({ dates: [] }, { startsOn: "2026-12-01", endsOn: "2026-12-31" }).outcome).toBe("missing");
  });

  it("refuses pasted links, including YouTube and Instagram", () => {
    expect(isSocialLink("https://www.youtube.com/watch?v=abc")).toBe(true);
    expect(isSocialLink("https://www.instagram.com/reel/abc")).toBe(true);
    expect(rejectsPastedLink("https://cdn.example.com/wave.mp4")).toBe(true);
    expect(rejectsPastedLink("")).toBe(false);
    expect(FILE_ONLY_MESSAGE).toContain("Instagram");
  });
});

describe("Monday drop", () => {
  it("authorizes the cron and writes a verdict letter without sending when Resend is missing", async () => {
    expect(cronAuthorized(null, undefined)).toBe(false);
    expect(cronAuthorized("Bearer secret", "secret")).toBe(true);
    expect(cronAuthorized("Bearer other", "secret")).toBe(false);
    expect(isSaoPauloMonday(new Date("2026-11-23T12:00:00.000Z"))).toBe(true);
    expect(isBoardDropOpen(new Date("2026-11-23T12:00:00.000Z"))).toBe(false);
    expect(isBoardDropOpen(new Date("2026-11-23T15:00:00.000Z"))).toBe(true);
    expect(isSaoPauloMonday(new Date("2026-11-24T15:00:00.000Z"))).toBe(false);
    expect(skipsVisitorGate("/api/cron/monday-verdict", null)).toBe(false);
    expect(
      skipsVisitorGate("/api/cron/monday-verdict", null, "Bearer secret", "/api/cron/monday-verdict", "secret"),
    ).toBe(true);
    const letter = verdictLetter({
      name: "Joao",
      lines: [{ place: 2, title: "Best Tube" }],
      revealUrl: "https://gsr.surf/verdict",
    });
    expect(letter.subject).toContain("Monday");
    expect(letter.text).toContain("12:00 São Paulo time");
    expect(letter.text).toContain("https://gsr.surf/verdict");
    const sent = await sendVerdictEmail({ apiKey: "", to: "a@gsr.surf", letter });
    expect(sent).toEqual({ sent: false, reason: "not_configured" });
    expect(VERDICT_FROM).toBe("GSR <no-reply@gsr.surf>");
  });
});
