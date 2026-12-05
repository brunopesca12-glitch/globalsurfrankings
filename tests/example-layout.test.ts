import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exampleNotice } from "@/components/light-ui";

describe("example ranking and lineup cards", () => {
  it("labels the existing banner Illustrative / Ilustrativo and does not put a play control on the placeholders", () => {
    expect(exampleNotice("en")).toBe("Example layout. No real data yet. Illustrative.");
    expect(exampleNotice("pt")).toBe("Exemplo de layout. Ainda sem dados reais. Ilustrativo.");
    const ranking = readFileSync("app/ranking/page.tsx", "utf8");
    expect(ranking).not.toContain("PlayGlyph");
    const lineup = readFileSync("app/lineup/page.tsx", "utf8");
    const example = lineup.slice(lineup.indexOf("{showExample ? ("), lineup.indexOf("{!showExample &&"));
    expect(example).toContain("EXAMPLE_STILLS");
    expect(example).not.toContain("PlayGlyph");
    expect(lineup).toContain("PlayGlyph");
  });
});
