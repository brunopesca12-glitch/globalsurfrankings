import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { judgeMediaWouldServe, type OpenPairBallot } from "@/lib/judge-video";

const open: OpenPairBallot = {
  status: "OPEN",
  entryId: "drawn",
  boardEntryIds: ["adult-board"],
  lo: 0,
  hi: 1,
};

describe("judgment actions use the media route guard", () => {
  it("castComparison refuses a minor pair when the secret is missing and allows an adult pair", () => {
    expect(judgeMediaWouldServe({ entryId: "drawn", minor: true, ballots: [open], secret: null })).toBe(false);
    expect(judgeMediaWouldServe({ entryId: "adult-board", minor: false, ballots: [open], secret: null })).toBe(true);
    expect(judgeMediaWouldServe({ entryId: "drawn", minor: true, ballots: [open], secret: "set" })).toBe(true);
  });

  it("sealPlacement refuses only the minor wave the media route would not send", () => {
    const seat: OpenPairBallot = { status: "OPEN", entryId: "drawn", boardEntryIds: [], lo: 0, hi: 0 };
    expect(judgeMediaWouldServe({ entryId: "drawn", minor: true, ballots: [seat], secret: null })).toBe(false);
    expect(judgeMediaWouldServe({ entryId: "drawn", minor: false, ballots: [seat], secret: null })).toBe(true);
  });

  it("placeWave stays open for an adult when the secret is missing", () => {
    expect(judgeMediaWouldServe({ entryId: "drawn", minor: false, ballots: [open], secret: null })).toBe(true);
    expect(judgeMediaWouldServe({ entryId: "missing", minor: false, ballots: [open], secret: null })).toBe(false);
    const source = readFileSync("app/actions/ballot.ts", "utf8");
    for (const name of ["castComparison", "sealPlacement", "placeWave"]) {
      const start = source.indexOf(`export async function ${name}`);
      const next = source.indexOf("export async function", start + 10);
      const body = source.slice(start, next);
      expect(body).toContain("judgeMediaRefusesBallot");
      // A refusal still lands on the desk. refusedTarget picks "?error=left" when the wave left judging,
      // and "?error=1" (the generic notice) for everything else.
      expect(body).toContain("refusedTarget");
      expect(body.toLowerCase()).not.toContain("minor");
      expect(body).not.toContain("error=held");
    }
    const helper = source.slice(source.indexOf("async function refusedTarget"), source.indexOf("export async function castComparison"));
    expect(helper).toContain('"/judge/ballot?error=left"');
    expect(helper).toContain('"/judge/ballot?error=1"');
    expect(readFileSync("app/actions/feed.ts", "utf8")).toContain("judgeMediaRefusesBallot");
  });
});
