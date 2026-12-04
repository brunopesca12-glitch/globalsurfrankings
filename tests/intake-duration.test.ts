import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function maxDuration(file: string): number | null {
  const match = /export const maxDuration = (\d+);/.exec(readFileSync(file, "utf8"));
  return match ? Number(match[1]) : null;
}

describe("intake maxDuration", () => {
  it("sets 300 on the pages whose POST runs submitEntry", () => {
    expect(maxDuration("app/enter/page.tsx")).toBe(300);
    expect(maxDuration("app/pt/enter/page.tsx")).toBe(300);
    const action = readFileSync("app/actions/entry.ts", "utf8");
    expect(action.startsWith('"use server"')).toBe(true);
    expect(action).not.toMatch(/export const maxDuration/);
  });

  it("scales the bytea transaction with the longer function", () => {
    expect(readFileSync("app/actions/entry.ts", "utf8")).toContain("{ timeout: 100_000 }");
  });
});
