import { describe, expect, it } from "vitest";
import { canonicalize } from "@/lib/public-log/jcs";
import { commitmentOf } from "@/lib/public-log/ballot-events";
import { checkOpenings, type LogRow } from "@/lib/public-log/from-log";
import { ballotsFromOpenings } from "@/lib/public-log/openings";

const round = { contest: { category: "OPEN", sex: "M", theme: "pool" }, isoWeek: 5, isoYear: 2044 };
const salt = (n: number) => n.toString(16).padStart(64, "0");
function version(items: { college: string; entry: string; place: number }[], s: string) {
  const ballot = canonicalize({ items, round });
  return { ballot, salt: s, commitment: commitmentOf(ballot, s) };
}
const row = (tipo: string, content: unknown): LogRow => ({ tipo, conteudo: canonicalize(content) });

describe("ballots opened at close (Pacote nº 4 instr. 4, ORDEM 12/12 nº 2)", () => {
  const v1 = version([{ college: "PUBLIC", entry: "a", place: 1 }], salt(1));
  const v2 = version([{ college: "PUBLIC", entry: "a", place: 2 }, { college: "PUBLIC", entry: "b", place: 1 }], salt(2));
  const week = [
    row("ballot_commitment", { action: "vote", commitment: v1.commitment, count: 1, replaces: null, round }),
    row("ballot_commitment", { action: "change", commitment: v2.commitment, count: 2, replaces: v1.commitment, round }),
  ];
  const opening = (v: typeof v1, extra: Record<string, unknown> = {}) =>
    row("ballot_opening", { run: "r1", judge: "kelly", round, ballot: v.ballot, salt: v.salt, commitment: v.commitment, committedAtMs: 1, ...extra });

  it("the final version opens cleanly", () => {
    expect(checkOpenings([...week, opening(v2)])).toBeNull();
  });

  it("an opening that is not the final version, does not match, or was never committed is caught at that row", () => {
    expect(checkOpenings([...week, opening(v1)])).toEqual({ index: 2, reason: "opened ballot is not the final version" });
    expect(checkOpenings([...week, opening({ ...v2, salt: salt(3) })])).toEqual({ index: 2, reason: "opened ballot does not match its commitment" });
    const stray = version([{ college: "PUBLIC", entry: "z", place: 1 }], salt(9));
    expect(checkOpenings([...week, opening(stray)])).toEqual({ index: 2, reason: "opened ballot was never committed before the opening" });
    expect(checkOpenings([...week, opening(v2, { round: { ...round, isoWeek: 6 } })])).toEqual({ index: 2, reason: "opened ballot belongs to another round" });
  });

  it("before close the log holds no judge, no wave and no place", () => {
    for (const event of week) {
      expect(Object.keys(JSON.parse(event.conteudo)).sort()).toEqual(["action", "commitment", "count", "replaces", "round"]);
    }
  });

  it("counts the latest opening per judge and round, by judge name, leaving out a judge's own wave", () => {
    const openings = [
      { judge: "kelly", commitment: v1.commitment, round, ballot: v1.ballot },
      { judge: "kelly", commitment: v2.commitment, round, ballot: v2.ballot },
      { judge: "gabriel", commitment: "c", round, ballot: canonicalize({ items: [{ college: "RANKED", entry: "a", place: 3 }, { college: "RANKED", entry: "b", place: 4 }], round }) },
    ];
    const byEntry = ballotsFromOpenings(openings, new Set(["a", "b"]), [{ judge: "gabriel", entry: "b" }]);
    expect(byEntry.get("a")).toEqual([
      { judge: "gabriel", college: "RANKED", place: 3 },
      { judge: "kelly", college: "PUBLIC", place: 2 },
    ]);
    expect(byEntry.get("b")).toEqual([{ judge: "kelly", college: "PUBLIC", place: 1 }]);
  });
});
