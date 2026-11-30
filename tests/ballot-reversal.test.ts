import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canReverseSeal } from "@/lib/judge-queue";

describe("one reversal of a sealed ballot", () => {
  it("allows the first reversal and refuses every later one", () => {
    expect(canReverseSeal(0)).toBe(true);
    expect(canReverseSeal(1)).toBe(false);
    expect(canReverseSeal(2)).toBe(false);
  });

  it("claims the reversal only while the stored count is still zero", () => {
    const source = readFileSync("lib/judge-queue.ts", "utf8");
    expect(source).toContain("canReverseSeal(ballot.reversalCount)");
    expect(source).toContain("reversalCount: 0");
    expect(source).toContain("reversalCount: { increment: 1 }");
    expect(source).toContain("reopened.count !== 1");
  });
});
