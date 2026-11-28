import { describe, expect, it } from "vitest";
import { appNow, assertQaHarness, harnessAllowed } from "@/lib/qa-clock";

describe("QA clock", () => {
  it("uses GSR_TEST_NOW outside production", () => {
    const env = { VERCEL_ENV: "preview", GSR_TEST_NOW: "2026-11-28T15:00:00.000Z" } as unknown as NodeJS.ProcessEnv;
    expect(harnessAllowed(env)).toBe(true);
    expect(appNow(env).toISOString()).toBe("2026-11-28T15:00:00.000Z");
  });

  it("throws in production when the clock or the override is used", () => {
    const env = { VERCEL_ENV: "production", GSR_TEST_NOW: "2026-11-28T15:00:00.000Z" } as unknown as NodeJS.ProcessEnv;
    expect(harnessAllowed(env)).toBe(false);
    expect(() => appNow(env)).toThrow(/GSR_TEST_NOW is refused in production/);
    expect(() => assertQaHarness(env)).toThrow(/refused in production/);
    expect(appNow({ VERCEL_ENV: "production" } as unknown as NodeJS.ProcessEnv, new Date("2026-01-01T00:00:00.000Z")).toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });
});
