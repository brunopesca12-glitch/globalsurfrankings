import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  banRecordUntil,
  decidedFootageUntil,
  decisionClaimed,
  dueFootageWhere,
  heldEntryIds,
  planCaseClose,
} from "@/lib/footage-hold";
import { removalRetainUntil } from "@/lib/entry-removal";

const day = 86_400_000;

describe("footage stays while a case is open", () => {
  const entries = [
    { id: "clear", athleteUserId: "u1", reviewStatus: "CLEAR", unresolvedFlag: false },
    { id: "review", athleteUserId: "u1", reviewStatus: "PENDING_REVIEW", unresolvedFlag: false },
    { id: "flagged", athleteUserId: "u2", reviewStatus: "CLEAR", unresolvedFlag: true },
    { id: "other", athleteUserId: "u3", reviewStatus: "CLEAR", unresolvedFlag: false },
  ];

  it("holds review, an unresolved flag, an entry case, and every wave of an account case", () => {
    expect(
      heldEntryIds(entries, [
        { userId: "u3", entryId: null },
        { userId: "u9", entryId: "other" },
      ]).sort(),
    ).toEqual(["flagged", "other", "review"]);
    expect(heldEntryIds(entries, [{ userId: "u2", entryId: "flagged" }]).sort()).toEqual(["flagged", "review"]);
    expect(heldEntryIds(entries, []).sort()).toEqual(["flagged", "review"]);
  });

  it("leaves a decided case off the hold and keeps the due filter off held ids", () => {
    expect(heldEntryIds(entries, [])).not.toContain("clear");
    const now = new Date("2027-06-01T00:00:00.000Z");
    expect(dueFootageWhere(now, ["review"])).toEqual({
      retainUntil: { lte: now },
      entryId: { notIn: ["review"] },
    });
    expect(dueFootageWhere(now, [])).toEqual({ retainUntil: { lte: now } });
  });
});

describe("a decision restamps footage for 30 days and a ban keeps hashes for five years", () => {
  const decidedAt = new Date("2027-03-01T12:00:00.000Z");
  const entry = {
    id: "wave",
    contentSha256: "abc",
    publicSha256: "def",
    frameHashes: ["frame"],
  };

  it("stamps both decisions at 30 days and writes EntryRemoval only for a ban", () => {
    const ban = planCaseClose({ decision: "BAN", decidedAt, entries: [entry] });
    const restore = planCaseClose({ decision: "RESTORE", decidedAt, entries: [entry] });
    expect(ban.retainUntil.getTime() - decidedAt.getTime()).toBe(30 * day);
    expect(restore.retainUntil.toISOString()).toBe(ban.retainUntil.toISOString());
    expect(restore.removals).toEqual([]);
    expect(ban.removals).toEqual([
      {
        entryId: "wave",
        contentSha256: "abc",
        publicSha256: "def",
        frameHashes: ["frame"],
        decidedAt,
        purgeAfter: banRecordUntil(decidedAt),
      },
    ]);
    expect(ban.removals[0]!.purgeAfter.toISOString()).toBe(removalRetainUntil(decidedAt).toISOString());
    expect(ban.retainUntil.getTime()).toBeLessThan(ban.removals[0]!.purgeAfter.getTime());
    expect(decidedFootageUntil(decidedAt).toISOString()).toBe(ban.retainUntil.toISOString());
  });

  it("reloads the held waves immediately before each footage delete", () => {
    const route = readFileSync("app/api/cron/purge-footage/route.ts", "utf8");
    const originals = route.indexOf("privateFootage.deleteMany");
    const frames = route.indexOf("entryKeyframe.deleteMany");
    const firstLoad = route.indexOf("loadHeldFootageIds()");
    const secondLoad = route.indexOf("loadHeldFootageIds()", firstLoad + 1);
    expect(firstLoad).toBeGreaterThan(-1);
    expect(firstLoad).toBeLessThan(originals);
    expect(secondLoad).toBeGreaterThan(originals);
    expect(secondLoad).toBeLessThan(frames);
    const hold = readFileSync("lib/held-footage.ts", "utf8");
    expect(hold).toContain('"OPEN"');
    expect(hold).toContain('"DEFENSE"');
    expect(hold).toContain("PENDING_REVIEW");
    expect(hold).toContain("resolvedAt: null");
  });

  it("records a ban only when this click is the one that decides the case", () => {
    expect(decisionClaimed(1)).toBe(true);
    expect(decisionClaimed(0)).toBe(false);
    expect(decisionClaimed(2)).toBe(false);
    const decision = readFileSync("app/actions/conduct.ts", "utf8");
    const route = readFileSync("app/api/cron/purge-footage/route.ts", "utf8");
    expect(decision).toContain("decisionClaimed(claimed.count)");
    expect(decision).toContain("planCaseClose");
    expect(decision).toContain("contentSha256");
    expect(decision).not.toContain("entryRemoval.deleteMany");
    expect(route).not.toContain("entryRemoval.deleteMany");
    expect(decision).not.toContain("5 * 365");
  });
});
