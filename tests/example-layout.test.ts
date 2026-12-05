import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exampleNotice } from "@/components/light-ui";

describe("example layout banner and play glyphs", () => {
  it("puts Illustrative/Ilustrativo inside the existing example banner", () => {
    expect(exampleNotice("en")).toBe("Illustrative example layout. No real data yet.");
    expect(exampleNotice("pt")).toBe("Exemplo de layout ilustrativo. Ainda sem dados reais.");
  });

  it("drops PlayGlyph from the example cards on /ranking", () => {
    const src = readFileSync("app/ranking/page.tsx", "utf8");
    expect(src).toContain("EXAMPLE_STILLS");
    expect(src).toContain("ExampleNote");
    expect(src).not.toContain("PlayGlyph");
  });

  it("drops PlayGlyph from the /lineup example cards and keeps it on real placed rows", () => {
    const src = readFileSync("app/lineup/page.tsx", "utf8");
    const exampleStart = src.indexOf("showExample ? (");
    const realStart = src.indexOf("visiblePlaced.length > 0");
    expect(exampleStart).toBeGreaterThan(-1);
    expect(realStart).toBeGreaterThan(exampleStart);
    expect(src.slice(exampleStart, realStart)).not.toContain("PlayGlyph");
    expect(src.slice(realStart)).toContain("PlayGlyph");
  });
});
