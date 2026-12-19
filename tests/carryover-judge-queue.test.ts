import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ballotWeekOpen, isCarryoverEntry } from "@/lib/iso-week";
import { ballotOnOpenDesk } from "@/lib/judge-queue";
import { visibleOpenBallots } from "@/lib/judgeable";
import { headerOpenBallotWhere } from "@/lib/header-judge-count";
import { judgingWeek } from "@/lib/iso-week";

/** Week 51 of 2026 is open. Week 49 is two closed weeks earlier. */
const WEEK_51 = new Date("2026-12-16T15:00:00.000Z");
const PRIOR = { isoYear: 2026, isoWeek: 49 };
const OPEN = { isoYear: 2026, isoWeek: 51 };

describe("carryover ballots on the /judge desk", () => {
  it("keeps an OPEN ballot for a week-49 QUORUM / DUTY / REVIEW wave while week 51 is open", () => {
    expect(judgingWeek(WEEK_51)).toEqual(OPEN);
    for (const holdReason of ["QUORUM", "DUTY", "REVIEW"] as const) {
      const entry = { ...PRIOR, holdReason, status: "SUBMITTED" };
      expect(isCarryoverEntry(entry, WEEK_51), holdReason).toBe(true);
      expect(ballotOnOpenDesk(entry, WEEK_51), holdReason).toBe(true);
      expect(ballotWeekOpen(entry, WEEK_51), holdReason).toBe(true);
    }
  });

  it("still hides an ordinary closed week, a future week, and a placed carryover", () => {
    expect(ballotOnOpenDesk({ ...PRIOR, holdReason: "NONE" }, WEEK_51)).toBe(false);
    expect(ballotOnOpenDesk({ ...PRIOR, holdReason: "CLEAR" }, WEEK_51)).toBe(false);
    expect(ballotOnOpenDesk({ isoYear: 2026, isoWeek: 52, holdReason: "QUORUM" }, WEEK_51)).toBe(false);
    expect(ballotOnOpenDesk({ ...OPEN, holdReason: "NONE" }, WEEK_51)).toBe(true);
    expect(ballotWeekOpen({ ...PRIOR, status: "PLACED", holdReason: "QUORUM" }, WEEK_51)).toBe(false);
    expect(isCarryoverEntry({ ...OPEN, holdReason: "QUORUM" }, WEEK_51)).toBe(false);
  });

  it("shows the carryover OPEN ballot in the visible desk list instead of dropping it", () => {
    const carry = {
      id: "carry-49",
      status: "OPEN",
      entryStatus: "SUBMITTED",
      current: true,
    };
    const ordinaryClosed = {
      id: "closed-none",
      status: "OPEN",
      entryStatus: "SUBMITTED",
      current: true,
    };
    const week = [carry, ordinaryClosed]
      .filter((row) =>
        ballotOnOpenDesk(
          row.id === "carry-49" ? { ...PRIOR, holdReason: "QUORUM" } : { ...PRIOR, holdReason: "NONE" },
          WEEK_51,
        ),
      )
      .map((row) => ({ ballot: row, status: row.status, entryStatus: row.entryStatus, current: row.current }));
    expect(visibleOpenBallots(week, []).map((row) => row.id)).toEqual(["carry-49"]);
  });

  it("reads holdReason on the desk query and uses the same carryover rule as the draw", () => {
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    expect(queue).toContain("ballotOnOpenDesk");
    expect(queue).toContain("isCarryoverEntry");
    expect(queue).toContain("holdReason: true");
    expect(queue).toMatch(/ballotOnOpenDesk\(row\.entry, clock\)/);
    const desk = readFileSync("components/desktop/JudgeDesk.tsx", "utf8");
    expect(desk).toContain("ensureWeeklyQueue");
    expect(desk).toContain('mode="empty"');
    const header = headerOpenBallotWhere("judge-1", WEEK_51);
    expect(header.entry).toMatchObject({
      reviewStatus: "CLEAR",
      OR: [
        { isoYear: 2026, isoWeek: 51 },
        { holdReason: { in: ["QUORUM", "DUTY", "REVIEW"] } },
      ],
    });
  });
});
