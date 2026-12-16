import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HowItWorksLayers, HowItWorksDemo } from "@/components/HowItWorksLayers";
import { PtHowItWorks } from "@/components/pt/Pages";

vi.mock("next/navigation", () => ({ usePathname: () => "/how-it-works" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/image", () => ({ default: (props: { src: string }) => createElement("img", { src: props.src, alt: "" }) }));

const count = (text: string, needle: string) => text.split(needle).length - 1;

describe("/how-it-works (Bruno 09/12 10:20–10:22)", () => {
  const src = readFileSync("app/how-it-works/page.tsx", "utf8");
  const layers = renderToStaticMarkup(createElement(HowItWorksLayers, { locale: "en" }));

  it("cuts the repetitions: one judge-insert line, one ten-best-weeks rule, one See the rankings", () => {
    expect(count(src, "Each judge inserts one new wave into their own list.")).toBe(1);
    expect(count(src, "ten best weekly points")).toBe(1);
    expect(count(src, "See the rankings")).toBe(1);
  });

  it("puts the explanation on top and the demo at the very bottom", () => {
    expect(src.indexOf("<HowItWorksLayers")).toBeLessThan(src.indexOf("<HowItWorksDemo"));
    expect(src.lastIndexOf("<HowItWorksDemo")).toBeGreaterThan(src.lastIndexOf("</section>"));
    const demo = renderToStaticMarkup(createElement(HowItWorksDemo, { locale: "en" }));
    expect(demo).toContain('data-testid="judging-showcase"');
  });

  it("highlights the world champion and the Season World Ranking, then the friends", () => {
    expect(layers.indexOf("how-world-champion")).toBeLessThan(layers.indexOf("how-friends"));
    expect(layers).toContain("Season World Ranking");
    expect(layers).toContain("world champion");
    expect(layers.replace(/&#x27;/g, "'")).toContain("it doesn't matter if you're number 4,317 on the planet");
  });

  it("shows the 3, 3, 3 as three parallel lists of three, without a row-by-row claim", () => {
    const columns = layers.split('data-testid="how-matrix-column"').slice(1);
    expect(columns).toHaveLength(3);
    for (const column of columns) expect(column.match(/<li /g)?.length).toBeGreaterThanOrEqual(3);
    expect(columns.map((c) => c.match(/>([^<]+)<\/h3>/)?.[1])).toEqual(["Rankings", "Sponsorship", "Prize"]);
    expect(layers).toContain("36% weekly race");
    expect(layers).toContain("53% season tables");
    expect(layers).toContain("11% world champions");
    expect(layers).toContain("not a match line by line");
    expect(layers).not.toContain("<table");
    expect(layers.match(/Draft/g)!.length).toBeGreaterThanOrEqual(4);
    expect(layers).not.toContain("Rascunho");
  });

  it("has a Portuguese twin with the same structure", () => {
    const pt = renderToStaticMarkup(createElement(PtHowItWorks));
    expect(pt).toContain("Ranking Mundial da Temporada");
    expect(pt).toContain('data-testid="judging-showcase"');
    expect(count(pt, "Cada juiz coloca uma onda nova na própria lista.")).toBe(1);
    expect(count(pt, "Ver os rankings")).toBe(1);
  });
});
