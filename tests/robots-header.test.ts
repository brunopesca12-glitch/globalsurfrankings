import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("guardian noindex", () => {
  it("sends X-Robots-Tag on the English and Portuguese guardian paths", () => {
    const source = readFileSync("next.config.ts", "utf8");
    expect(source).toContain('source: "/guardian/:path*"');
    expect(source).toContain('source: "/pt/guardian/:path*"');
    expect(source).toContain('{ key: "X-Robots-Tag", value: "noindex, nofollow" }');
  });
});
