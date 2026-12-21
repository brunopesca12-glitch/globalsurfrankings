import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HomeShowcase } from "@/components/HomeShowcase";
import { HomeBoard } from "@/components/HomeBoard";
import { JudgingShowcase } from "@/components/JudgingShowcase";
import { HOME_VIDEOS, youtubeEmbedSrc } from "@/components/YouTubeEmbed";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/image", () => ({ default: (props: { src: string; alt: string }) => createElement("img", { src: props.src, alt: props.alt }) }));

describe("home showcase (Bruno 08/12 22:53, 09/12 10:04, 10:05)", () => {
  it("replaces the list demo with the judging showcase and the two YouTube embeds", () => {
    for (const locale of ["en", "pt"] as const) {
      const html = renderToStaticMarkup(createElement(HomeShowcase, { locale }));
      expect(html).toContain('data-testid="judging-showcase"');
      expect(html.match(/data-video-embed="youtube"/g)).toHaveLength(3);
      expect(html).toContain("youtube-nocookie.com/embed/L2Li5sLPi8k");
      expect(html).toContain(locale === "pt" ? "Como funciona o patrocínio" : "How Sponsorship Works");
      expect(html).not.toContain(locale === "pt" ? "How Sponsorship Works" : "Como funciona o patrocínio");
      expect(html).not.toContain('data-testid="draft-tag"');
      expect(html).not.toMatch(/>Draft<|>Rascunho</);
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
      expect(readFileSync(page, "utf8")).toContain("<DesktopLeaderboard");
      expect(readFileSync(page, "utf8")).not.toContain("<InsertDemo");
      expect(readFileSync(page, "utf8")).not.toContain("<HomeShowcase");
    }
  });

  it("embeds exactly the two ordered videos: nocookie host, lazy, no autoplay, fits 390px", () => {
    const html = renderToStaticMarkup(createElement(HomeShowcase, { locale: "en" }));
    const srcs = [...html.matchAll(/<iframe[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, "&"));
    expect(srcs).toHaveLength(3);
    expect(srcs[0]).toContain("https://www.youtube-nocookie.com/embed/usqp0f6_xaw?");
    expect(srcs[1]).toContain("https://www.youtube-nocookie.com/embed/6Z91uSAVOD0?");
    expect(srcs[2]).toContain("https://www.youtube-nocookie.com/embed/L2Li5sLPi8k?");
    for (const src of srcs) expect(src).not.toMatch(/autoplay/i);
    expect(html.match(/loading="lazy"/g)).toHaveLength(3);
    expect(html).not.toMatch(/autoplay[;"]/);
    // 16:9 box, full width of its column: no fixed pixel width that would overflow a 390px phone.
    expect(html.match(/aspect-video w-full/g)).toHaveLength(3);
    expect(html).not.toMatch(/<iframe[^>]*\swidth=/);
    // in order: How GSR works first, How judging works second
    expect(html.indexOf("usqp0f6_xaw")).toBeLessThan(html.indexOf("6Z91uSAVOD0"));
    const pt = renderToStaticMarkup(createElement(HomeShowcase, { locale: "pt" }));
    expect(pt).toContain("Como funciona o julgamento");
    expect(pt).toContain("um juiz coloca a onda no ranking dele");
    expect(pt).toContain("Julgar · Pool Ride · Open masculino");
    expect(pt).not.toContain("stockpile");
    expect(pt).not.toContain("Men's Open");
  });

  it("refuses an id that is not a YouTube video id", () => {
    expect(() => youtubeEmbedSrc("x\"onload=1")).toThrow();
    expect(youtubeEmbedSrc(HOME_VIDEOS.howItWorks)).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/usqp0f6_xaw\?/);
  });
});
