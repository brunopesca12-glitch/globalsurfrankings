import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HomeShowcase } from "@/components/HomeShowcase";
import { HomeBoard } from "@/components/HomeBoard";
import { JudgingShowcase } from "@/components/JudgingShowcase";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/image", () => ({ default: (props: { src: string; alt: string }) => createElement("img", { src: props.src, alt: props.alt }) }));

describe("home showcase (Bruno 08/12 22:53, 09/12 10:04, 10:05)", () => {
  it("replaces the list demo with the judging showcase and two reserved video spaces, marked draft", () => {
    for (const locale of ["en", "pt"] as const) {
      const html = renderToStaticMarkup(createElement(HomeShowcase, { locale }));
      expect(html).toContain('data-testid="judging-showcase"');
      expect(html.match(/data-video-slot="placeholder"/g)).toHaveLength(2);
      expect(html).toContain("Rascunho");
      expect(html).not.toContain("<video");
      expect(html).not.toContain("Place a wave in the list");
      expect(html.indexOf("judging-showcase")).toBeLessThan(html.indexOf("home-video-how-it-works"));
    }
    expect(renderToStaticMarkup(createElement(HomeShowcase, { locale: "en" }))).toContain("How judging works");
  });

  it("walks submit, stockpile, judge, rank with example stills only", () => {
    const html = renderToStaticMarkup(createElement(JudgingShowcase, { locale: "en" }));
    for (const step of ["Submit", "Stockpile", "Judge", "Rank"]) expect(html).toContain(step);
    expect(html).toContain("gsr-sc-finger");
    expect([...html.matchAll(/src="([^"]+)"/g)].every((m) => m[1]!.startsWith("/illustrative/"))).toBe(true);
    expect(readFileSync("app/globals.css", "utf8")).toContain("prefers-reduced-motion");
  });

  it("drops the 'December is a closed test' line from the home", () => {
    const en = renderToStaticMarkup(createElement(HomeBoard, { locale: "en", signedIn: false, editions: new Map() }));
    const pt = renderToStaticMarkup(createElement(HomeBoard, { locale: "pt", signedIn: false, editions: new Map() }));
    expect(en).not.toContain("December is a closed test.");
    expect(pt).not.toContain("Dezembro é um teste fechado.");
    for (const page of ["app/page.tsx", "app/pt/page.tsx"]) {
      expect(readFileSync(page, "utf8")).toContain("<HomeShowcase");
      expect(readFileSync(page, "utf8")).not.toContain("<InsertDemo");
    }
  });
});
