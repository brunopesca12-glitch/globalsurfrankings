import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeShowcase } from "@/components/HomeShowcase";

describe("home bottom block (Bruno 09/12 10:19)", () => {
  it("sits on the green bg-ocean block with white text on both home pages", () => {
    for (const file of ["app/page.tsx", "app/pt/page.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain('data-testid="home-green" className="scroll-mt-24 bg-ocean text-paper"');
      expect(source.indexOf("home-green")).toBeLessThan(source.indexOf("<HomeShowcase"));
    }
  });

  it("carries the small text-sand kicker and the dark showcase in English and Portuguese", () => {
    const en = renderToStaticMarkup(createElement(HomeShowcase, { locale: "en" }));
    const pt = renderToStaticMarkup(createElement(HomeShowcase, { locale: "pt" }));
    expect(en).toMatch(/text-sand[^>]*>How it works</);
    expect(pt).toMatch(/text-sand[^>]*>Como funciona</);
    expect(en).toContain("border-white/40");
    expect(en).toContain('data-testid="home-video-how-it-works"');
    expect(en).toContain('data-testid="home-video-how-judging"');
  });
});
