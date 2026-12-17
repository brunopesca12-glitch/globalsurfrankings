import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { addOneYear, isUserCurrentlyBanned } from "@/lib/ban";
import { ballotWeekOpen, isCarryoverEntry } from "@/lib/iso-week";
import { isEligibleForJudgeDraw } from "@/lib/judge-queue";
import { compareSeasonRows, seasonRankingTotals, seasonTiebreaks } from "@/lib/season-rank";
import { sortRanking } from "@/lib/ranking-columns";
import { fiveRows } from "@/lib/top-five";
import type { RankingRow } from "@/lib/data";
import { pointsForWave, weeklyPlaceForNew, weeklyPlacesInOrder, type StandingWave } from "@/lib/weekly-standings";
import { placementPoints } from "@/lib/points";
import type { CollegeBallot } from "@/lib/median";

const MONDAY = new Date("2026-03-09T03:05:00.000Z");
const OPEN_WEEK = { isoYear: 2026, isoWeek: 11 };
const CLOSED_WEEK = { isoYear: 2026, isoWeek: 10 };

function seat(college: CollegeBallot["college"], place: number): CollegeBallot {
  return { college, place };
}

function wave(id: string, createdAt: number, seats: CollegeBallot[]): StandingWave {
  return { id, createdAt, seats };
}

function ranking(name: string, points: number, extra: Partial<RankingRow> = {}): RankingRow {
  return {
    athleteId: name,
    displayName: name,
    slug: name.toLowerCase(),
    verification: "VERIFIED",
    verifiedAt: null,
    city: null,
    hashtags: [],
    points,
    results: 1,
    publicProfile: true,
    clipEntryId: null,
    ...extra,
  };
}

function draw(holdReason: string, held = false) {
  return isEligibleForJudgeDraw(
    {
      id: "wave",
      athleteId: "surfer",
      category: "OPEN",
      sex: "M",
      themeId: "theme",
      ...CLOSED_WEEK,
      holdReason,
      athlete: null,
    },
    {
      now: MONDAY,
      today: "2026-03-09",
      heldIds: held ? new Set(["wave"]) : new Set(),
      judgeAthleteId: "judge",
      forbidden: new Set(),
    },
  );
}

describe("item 2: Art. 17 rollover stays judgeable", () => {
  it("draws a closed-week quorum wave and a released duty wave, and not an ordinary closed week", () => {
    expect(isCarryoverEntry({ ...CLOSED_WEEK, holdReason: "QUORUM" }, MONDAY)).toBe(true);
    expect(isCarryoverEntry({ ...CLOSED_WEEK, holdReason: "DUTY" }, MONDAY)).toBe(true);
    expect(isCarryoverEntry({ ...CLOSED_WEEK, holdReason: "NONE" }, MONDAY)).toBe(false);
    expect(isCarryoverEntry({ ...OPEN_WEEK, holdReason: "NONE" }, MONDAY)).toBe(false);
    expect(draw("QUORUM")).toBe(true);
    expect(draw("DUTY")).toBe(true);
    expect(draw("DUTY", true)).toBe(false);
    expect(draw("NONE")).toBe(false);
    expect(
      isEligibleForJudgeDraw(
        {
          id: "open",
          athleteId: "surfer",
          category: "OPEN",
          sex: "M",
          themeId: "theme",
          ...OPEN_WEEK,
          holdReason: "NONE",
          athlete: null,
        },
        {
          now: MONDAY,
          today: "2026-03-09",
          heldIds: new Set(),
          judgeAthleteId: "judge",
          forbidden: new Set(),
        },
      ),
    ).toBe(true);
  });

  it("seals a still-submitted rollover and rejects a placed or ordinary closed week", () => {
    expect(ballotWeekOpen({ ...CLOSED_WEEK, status: "SUBMITTED", holdReason: "QUORUM" }, MONDAY)).toBe(true);
    expect(ballotWeekOpen({ ...CLOSED_WEEK, status: "SUBMITTED", holdReason: "DUTY" }, MONDAY)).toBe(true);
    expect(ballotWeekOpen({ ...CLOSED_WEEK, status: "SUBMITTED", holdReason: "NONE" }, MONDAY)).toBe(false);
    expect(ballotWeekOpen({ ...CLOSED_WEEK, status: "PLACED", holdReason: "QUORUM" }, MONDAY)).toBe(false);
    expect(ballotWeekOpen({ ...OPEN_WEEK, status: "SUBMITTED", holdReason: "NONE" }, MONDAY)).toBe(true);
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    expect(queue).toContain("isCarryoverEntry");
    expect(queue).toContain("ballotWeekOpen");
    expect(readFileSync("lib/verdict.ts", "utf8")).toContain('holdReason: "DUTY"');
    expect(readFileSync("lib/entry-hold.ts", "utf8")).toContain("No one is required to do the impossible.");
  });
});

describe("item 3: Art. 19 weekly points and Art. 20 tiebreakers", () => {
  it("ranks a week's waves by resultant and scores points from that weekly place", () => {
    const places = weeklyPlaceForNew(
      [
        wave("late", 2, [seat("PUBLIC", 1)]),
        wave("early", 1, [seat("PUBLIC", 2)]),
      ],
      [wave("kept", 0, [seat("PUBLIC", 3)])],
    );
    expect(places.get("late")).toBe(1);
    expect(places.get("early")).toBe(2);
    expect(places.has("kept")).toBe(false);
    expect(pointsForWave({ weeklyPlace: 1, boardPlace: 9, weeklyEntrants: 3, boardEntrants: 40 })).toBe(placementPoints(1, 3));
    expect(pointsForWave({ weeklyPlace: 2, boardPlace: 1, weeklyEntrants: 3, boardEntrants: 40 })).toBe(571);
    expect(pointsForWave({ weeklyPlace: null, boardPlace: 4, weeklyEntrants: 1, boardEntrants: 10 })).toBe(placementPoints(4, 10));
  });

  it("renumbers a week after a void without using the cumulative board", () => {
    const next = weeklyPlacesInOrder([
      wave("a", 2, [seat("PUBLIC", 2)]),
      wave("b", 1, [seat("LEGENDS", 1)]),
    ]);
    expect(next.get("b")).toBe(1);
    expect(next.get("a")).toBe(2);
  });

  it("sums the best ten weekly scores and breaks ties in Art. 20 order", () => {
    const rows = [
      { athleteId: "ada", isoYear: 2027, isoWeek: 1, modalityKey: "tube", points: 100, weeklyPlace: 2 },
      { athleteId: "bea", isoYear: 2027, isoWeek: 1, modalityKey: "tube", points: 100, weeklyPlace: 1 },
      { athleteId: "ada", isoYear: 2027, isoWeek: 2, modalityKey: "tube", points: 50, weeklyPlace: 3 },
      { athleteId: "cio", isoYear: 2027, isoWeek: 1, modalityKey: "tube", points: 100, weeklyPlace: 4 },
      { athleteId: "cio", isoYear: 2027, isoWeek: 2, modalityKey: "tube", points: 10, weeklyPlace: 5 },
    ];
    expect(seasonRankingTotals(rows).get("ada")).toEqual({ points: 150, results: 2 });
    const breaks = seasonTiebreaks(rows);
    expect(breaks.get("bea")).toEqual({ weeklyWins: 1, bestResultant: 1, activeWeeks: 1 });
    expect(breaks.get("ada")).toEqual({ weeklyWins: 0, bestResultant: 2, activeWeeks: 2 });
    expect(breaks.get("cio")?.activeWeeks).toBe(2);
    const ordered = ["ada", "bea", "cio"].sort((left, right) =>
      compareSeasonRows(
        { athleteId: left, points: 100, ...breaks.get(left) },
        { athleteId: right, points: 100, ...breaks.get(right) },
      ),
    );
    expect(ordered[0]).toBe("bea");
    const samePoints = [
      ranking("ada", 100, { weeklyWins: 0, bestResultant: 2, activeWeeks: 1 }),
      ranking("bea", 100, { weeklyWins: 1, bestResultant: 4, activeWeeks: 1 }),
      ranking("cio", 100, { weeklyWins: 0, bestResultant: 1, activeWeeks: 1 }),
      ranking("dio", 100, { weeklyWins: 0, bestResultant: 2, activeWeeks: 3 }),
      ranking("eo", 80, { weeklyWins: 9, bestResultant: 1, activeWeeks: 9 }),
    ];
    expect(sortRanking(samePoints).map((row) => row.athleteId)).toEqual(["bea", "cio", "dio", "ada", "eo"]);
    expect(fiveRows(samePoints).map((row) => row.name)).toEqual(["bea", "cio", "dio", "ada", "eo"]);
    const tied = [
      ranking("zed", 10, { weeklyWins: 0, bestResultant: 3, activeWeeks: 1 }),
      ranking("amy", 10, { weeklyWins: 0, bestResultant: 3, activeWeeks: 1 }),
    ];
    expect(sortRanking(tied).map((row) => row.athleteId)).toEqual(["amy", "zed"]);
    const orders = readFileSync("lib/payment-orders.ts", "utf8");
    expect(orders).toContain("compareSeasonRows");
    expect(readFileSync("app/ranking/page.tsx", "utf8")).toContain("sortRanking");
    expect(readFileSync("lib/top-five.ts", "utf8")).toContain("compareSeasonRows");
  });
});

describe("item 4: Season 1 judge reputation stays internal", () => {
  it("drops the public judge list, the name toggle, and the public eye score", () => {
    const history = readFileSync("app/judge/history/page.tsx", "utf8");
    const eye = readFileSync("app/eye/page.tsx", "utf8");
    const duel = readFileSync("components/DuelStage.tsx", "utf8");
    expect(history).not.toContain("setJudgeNamePublic");
    expect(history).not.toContain("meanAbsoluteDeviation");
    expect(history).toContain("internal record");
    expect(history).toContain("registro interno");
    expect(eye).not.toContain("Golden Eye");
    expect(eye).not.toContain("Shorebreak");
    expect(eye).not.toContain("loadEyeSnapshot");
    expect(eye).toContain("Ballots recorded");
    expect(eye).toContain("Cédulas registradas");
    expect(duel).not.toContain("eye.level");
    expect(duel).not.toContain("eye.score");
    expect(readFileSync("lib/eye.ts", "utf8")).toContain("Golden Eye");
    expect(readFileSync("lib/tribunal.ts", "utf8")).toContain("meanAbsoluteDeviation");
  });
});

describe("item 5: Art. 32 watermark is GSR alone", () => {
  it("does not draw the long name, and the corner mark has no subtitle band", () => {
    const source = readFileSync("scripts/envelope-assets.py", "utf8");
    const bug = source.slice(source.indexOf("def bug"), source.indexOf("def static_font"));
    expect(bug).not.toContain("GLOBAL SURF RANKINGS");
    expect(bug).toContain('"GSR"');
    const png = readFileSync("assets/envelope/bug.png");
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(png.length).toBeGreaterThan(1000);
    const ihdr = png.indexOf(Buffer.from("IHDR"));
    expect(png.readUInt32BE(ihdr + 4)).toBe(1280);
    expect(png.readUInt32BE(ihdr + 8)).toBe(720);
    expect(png[ihdr + 12]).toBe(8);
    expect(png[ihdr + 13]).toBe(6);
    const pixels = decodeRgba(png);
    let gsr = 0;
    let subtitle = 0;
    for (let y = 0; y < 720; y += 1) {
      for (let x = 0; x < 1280; x += 1) {
        if (pixels[(y * 1280 + x) * 4 + 3]! <= 8) continue;
        if (y >= 72) subtitle += 1;
        else gsr += 1;
      }
    }
    expect(gsr).toBeGreaterThan(100);
    expect(subtitle).toBe(0);
  });
});

function decodeRgba(png: Buffer): Buffer {
  const idat: Buffer[] = [];
  let offset = 8;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IDAT") idat.push(data);
    if (type === "IEND") break;
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const width = 1280;
  const height = 720;
  const bpp = 4;
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]!;
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const prev = y === 0 ? null : out.subarray((y - 1) * stride, y * stride);
    const dest = out.subarray(y * stride, (y + 1) * stride);
    for (let index = 0; index < stride; index += 1) {
      const left = index >= bpp ? dest[index - bpp]! : 0;
      const up = prev ? prev[index]! : 0;
      const upLeft = prev && index >= bpp ? prev[index - bpp]! : 0;
      const value = row[index]!;
      if (filter === 0) dest[index] = value;
      else if (filter === 1) dest[index] = (value + left) & 255;
      else if (filter === 2) dest[index] = (value + up) & 255;
      else if (filter === 3) dest[index] = (value + Math.floor((left + up) / 2)) & 255;
      else {
        const estimate = left + up - upLeft;
        const pa = Math.abs(estimate - left);
        const pb = Math.abs(estimate - up);
        const pc = Math.abs(estimate - upLeft);
        const nearest = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        dest[index] = (value + nearest) & 255;
      }
    }
  }
  return out;
}

describe("item 6: one-year ban, fraud void, and the public record", () => {
  it("treats a ban as expired one year after it starts", () => {
    const started = new Date("2025-01-15T12:00:00.000Z");
    const until = addOneYear(started);
    expect(until.toISOString()).toBe("2026-01-15T12:00:00.000Z");
    expect(isUserCurrentlyBanned({ bannedAt: started }, new Date("2026-01-15T11:59:59.000Z"))).toBe(true);
    expect(isUserCurrentlyBanned({ bannedAt: started }, until)).toBe(false);
    expect(isUserCurrentlyBanned({ bannedAt: started, bannedUntil: until }, new Date("2026-06-01T00:00:00.000Z"))).toBe(false);
    expect(isUserCurrentlyBanned({ bannedAt: null, bannedUntil: null })).toBe(false);
    expect(isUserCurrentlyBanned({ bannedAt: new Date() })).toBe(true);
  });

  it("records penalty and decision events, and voids a placed wave on the desk", () => {
    const conduct = readFileSync("app/actions/conduct.ts", "utf8");
    const review = readFileSync("app/actions/review.ts", "utf8");
    const page = readFileSync("app/admin/conduct/page.tsx", "utf8");
    expect(conduct).toContain('appendEvent(tx, "penalty"');
    expect(conduct).toContain('appendEvent(tx, "decision"');
    expect(conduct).toContain("bannedUntil: addOneYear(now)");
    expect(conduct).toContain("voidPlacedEntry");
    expect(review).toContain('appendEvent(tx, "penalty"');
    expect(review).toContain('appendEvent(tx, "decision"');
    expect(readFileSync("lib/fraud-void.ts", "utf8")).toContain('appendEvent(tx, "wave_withdrawal"');
    expect(readFileSync("lib/fraud-void.ts", "utf8")).toContain('reason: "proven-fraud"');
    expect(page).not.toContain("A published ranking is not reopened.");
    expect(page).toContain("proven fraud");
    expect(page).toContain("Void for proven fraud");
    for (const file of ["lib/auth.ts", "app/actions/auth.ts", "lib/oauth-signin.ts", "app/actions/entry.ts", "app/judge/ballot/page.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("isUserCurrentlyBanned");
    }
  });
});
