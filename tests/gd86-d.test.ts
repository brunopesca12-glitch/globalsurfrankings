import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HomeShowcase } from "@/components/HomeShowcase";
import { SponsorsView } from "@/components/SponsorsView";
import { PtSponsors } from "@/components/pt/Pages";
import { TendersView } from "@/components/TendersView";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ART5_EN, ART5_TITLE, ART32_EN, ART32_TITLE, ART33_PRICE_FLOOR_EN, TITLE6_INTRO_EN } from "@/lib/constitution-text";
import { hasPortuguesePage } from "@/lib/locale-path";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));
vi.mock("next/image", () => ({ default: (props: { src: string; alt: string }) => createElement("img", { src: props.src, alt: props.alt }) }));

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

describe("GD-86 part D: home videos (12/12 15:16 embeds, item 14 Bruno 15/12 14:58)", () => {
  for (const locale of ["en", "pt"] as const) {
    it("shows three video slots on the " + locale + " home, including How Sponsorship Works", () => {
      const html = renderToStaticMarkup(createElement(HomeShowcase, { locale }));
      const block = html.slice(html.indexOf('data-testid="home-videos"'));
      expect(block).not.toBe("");
      expect(block.match(/data-video-embed="youtube"/g)).toHaveLength(3);
      expect(block).toContain("youtube-nocookie.com/embed/usqp0f6_xaw");
      expect(block).toContain("youtube-nocookie.com/embed/6Z91uSAVOD0");
      expect(block).toContain("youtube-nocookie.com/embed/L2Li5sLPi8k");
      const sponsor = block.slice(block.indexOf('data-testid="home-video-sponsor"'));
      const caption = locale === "pt" ? "Como funciona o patrocínio" : "How Sponsorship Works";
      expect(sponsor).toContain(caption);
      expect(sponsor).toContain('title="' + caption + '"');
      if (locale === "pt") expect(sponsor).not.toContain("How Sponsorship Works");
      expect(sponsor).not.toContain("autoplay");
      expect(sponsor).not.toContain("<video");
      expect(block.indexOf("6Z91uSAVOD0")).toBeLessThan(block.indexOf('data-testid="home-video-sponsor"'));
    });
  }
});

describe("GD-86 part D: Sponsors (items 10a, 10b, 13)", () => {
  const en = renderToStaticMarkup(createElement(SponsorsView, { samples: [] }));
  const pt = renderToStaticMarkup(createElement(PtSponsors, { samples: [] }));

  it("uses the invented brand names, one per seat", () => {
    for (const html of [en, pt]) {
      const seat = (id: string, next?: string) => html.slice(html.indexOf("sponsor-seat-" + id), next ? html.indexOf("sponsor-seat-" + next) : html.indexOf("sponsors-nomenclature"));
      expect(seat("founding", "modality")).toContain("[YOUR BRAND]");
      expect(seat("modality", "subranking")).toContain("[YOUR BRAND]");
      expect(seat("subranking")).toContain("[YOUR BRAND]");
      expect(html).not.toMatch(/valtora|ondara|rolex|halden/i);
      expect(html).not.toContain("{your brand}");
      expect(html).not.toContain("{founding presenter company}");
    }
  });

  it("makes Founding and Modality look like different seats, and drops the big yellow from the cards", () => {
    const founding = en.slice(en.indexOf('data-testid="sponsor-seat-founding"'), en.indexOf('data-testid="sponsor-seat-modality"'));
    const modality = en.slice(en.indexOf('data-testid="sponsor-seat-modality"'), en.indexOf('data-testid="sponsor-seat-subranking"'));
    const cls = (s: string) => s.match(/^[^>]*class="([^"]+)"/)?.[1];
    expect(cls(founding)).not.toBe(cls(modality));
    const seats = en.slice(en.indexOf('data-testid="sponsor-seat-founding"'), en.indexOf('data-testid="sponsors-nomenclature"'));
    expect(seats).not.toContain("#ffe94d");
    expect(seats).not.toContain("#c8ff3d");
    // Founding sits on the back cover as a discreet subtitle; Modality begins the cover name.
    expect(founding).toContain('data-testid="sponsor-frame-founding-back"');
    expect(founding).not.toContain('data-testid="sponsor-frame-modality-cover"');
    expect(modality).toContain('data-testid="sponsor-frame-modality-cover"');
  });

  it("shows where the sub-ranking sponsor appears: surface and extra card of up to 1.5 s after the back cover", () => {
    const sub = en.slice(en.indexOf('data-testid="sponsor-seat-subranking"'), en.indexOf('data-testid="sponsors-nomenclature"'));
    expect(sub).toContain('data-testid="sponsor-frame-subranking-surface"');
    expect(sub).toContain('data-testid="sponsor-frame-subranking-card"');
    expect(sub).toContain("Extra card · up to 1.5 s, after the back cover");
  });

  it("makes the three-column nomenclature clear", () => {
    const table = text(en.slice(en.indexOf('data-testid="sponsors-nomenclature"'), en.indexOf('data-testid="subranking-leaderboard-rule"')));
    for (const name of ["Tube", "Aerial", "Pool Tube", "Pool Aerial"]) expect(table).toContain(name);
    for (const name of [
      "Tube of the Week",
      "Aerial of the Week",
      "Big Paddle-In Wave of the Week",
      "Small-Wave Ride of the Week",
      "Frontside Line of the Week",
      "Backside Line of the Week",
      "Pool Tube of the Week",
    ])
      expect(table).toContain(name);
    for (const name of [
      "Tube Rider of the Year",
      "Aerialist of the Year",
      "Paddle-In Champion of the Year",
      "Small-Wave Surfer of the Year",
      "Frontside Surfer of the Year",
      "Backside Surfer of the Year",
      "Pool Tube Rider of the Year",
      "Global Surfer of the Year presented by [Leaderboard Sponsor]",
    ])
      expect(table).toContain(name);
    expect(table).toContain("[Modality Sponsor]");
  });

  it("states the sub-ranking leaderboard rule with Bruno's example, and links to /tenders", () => {
    for (const [html, href] of [
      [en, "/tenders"],
      [pt, "/pt/tenders"],
    ] as const) {
      const rule = text(html.slice(html.indexOf('data-testid="subranking-leaderboard-rule"')));
      expect(rule).toContain("[YOUR BRAND] Pacific Line Surf Club Ranking");
      expect(html).toContain('data-testid="sponsors-tenders-link"');
      expect(html).toContain('href="' + href + '"');
    }
  });

  it("embeds How Sponsorship Works at the top of Sponsors", () => {
    const pages = [
      [en, "How Sponsorship Works"],
      [pt, "Como funciona o patrocínio"],
    ] as const;
    for (const [page, caption] of pages) {
      const slot = page.slice(page.indexOf('data-testid="sponsors-video-slot"'));
      expect(slot.startsWith('data-testid="sponsors-video-slot"')).toBe(true);
      expect(slot).toContain("youtube-nocookie.com/embed/L2Li5sLPi8k");
      expect(slot).toContain('title="' + caption + '"');
      expect(slot).toContain(caption);
      expect(slot).not.toContain("autoplay");
      expect(page).not.toContain("<video");
      expect(page.indexOf('data-testid="sponsors-video-slot"')).toBeLessThan(page.indexOf("sponsor-seat-founding"));
    }
    expect(pt.slice(pt.indexOf('data-testid="sponsors-video-slot"'), pt.indexOf("sponsor-seat-founding"))).not.toContain(
      "How Sponsorship Works",
    );
  });
});

describe("GD-86 part D: /tenders (item 13)", () => {
  it("renders in EN and PT, quotes the Art. 33 floor and the Title 6 seats sentence, and shows no numeric price", () => {
    for (const locale of ["en", "pt"] as const) {
      const html = renderToStaticMarkup(createElement(TendersView, { locale }));
      const plain = text(html);
      expect(plain).toContain(ART33_PRICE_FLOOR_EN);
      expect(plain).toContain(TITLE6_INTRO_EN);
      expect(plain).toContain("[YOUR BRAND] Pacific Line Surf Club Ranking");
      expect(plain).not.toMatch(/[$€£R]\$\s*\d|\d[\d.,]*\s*(USD|BRL|EUR|dollars|reais|dólares)|\bUS\$|R\$/i);
      // Article and date references carry digits; no price does.
      expect(plain.replace(/Art\. \d+|Title \d+|Título \d+|\d\.\d ?s|\d\.\d+ ?s|15\/12 14:33/g, "")).not.toMatch(/\d/);
    }
    expect(hasPortuguesePage("/tenders")).toBe(true);
    expect(readFileSync("app/pt/tenders/page.tsx", "utf8")).toContain('locale="pt"');
  });
});

describe("GD-86 part D: Constitution Art. 32 (Bruno 15/12 15:00)", () => {
  const copy = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8").split("\n");
  const plain = (line: string) => line.replace(/\*\*/g, "").trim();

  it("product Art. 32 equals official file line 272, and the title equals line 270", () => {
    const art32 = copy.find((line) => line.startsWith("A wave's envelope carries")) ?? "";
    expect(art32.startsWith("A wave's envelope carries")).toBe(true);
    expect(ART32_EN).toBe(plain(art32));
    expect(ART32_TITLE).toBe("Art. 32 The envelope is sacred. ◆");
    expect(ART32_EN).toContain("the sub-ranking card (≤1.5s, after the back cover");
    expect(ART32_EN).not.toContain("vignette");
  });

  it("Art. 33 floor and Title 6 intro are literal slices of the official copy", () => {
    expect(copy.map(plain).join("\n")).toContain(ART33_PRICE_FLOOR_EN);
    expect(ART33_PRICE_FLOOR_EN.startsWith("Dynamic price floor")).toBe(true);
    expect(copy.map(plain)).toContain(TITLE6_INTRO_EN);
  });

  it("Art. 7 floor of 13 stays in the official copy", () => {
    expect(copy[66]).toBe("§1 A minor has the same experience as an adult, and meets exactly the same criteria. There is no separate path for a minor.");
  });
});

describe("GD-86 part D: Constitution Art. 5 (correction 15/12 15:19, Bruno t872u) and Art. 32, against the official text", () => {
  const copy = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8").split("\n");
  const plain = (line: string) => line.replace(/\*\*/g, "").trim();

  it("product EN Art. 5 equals official file line 53, and the title equals line 51", () => {
    expect(copy[52]!.startsWith("For Season 1 there are, per modality, these divisions")).toBe(true);
    expect(ART5_EN).toBe(plain(copy[52]!));
    expect(ART5_TITLE).toBe(plain(copy[50]!).replace(/^### /, ""));
    expect(ART5_EN).toContain("Open, Masters 40+, 50+, 60+, sub-18 and sub-15");
  });

  it("product EN Art. 32 equals official file line 272", () => {
    expect(ART32_EN).toBe(plain(copy.find((line) => line.startsWith("A wave's envelope carries")) ?? ""));
  });

  it("the old four-division Art. 5 text is gone from the repo's English Constitution copy and text constants", () => {
    const stale = /there are four divisions per modality|Further divisions will be added from Season 2/;
    expect(copy.join("\n")).not.toMatch(stale);
    expect([ART5_EN, ART32_EN, ART33_PRICE_FLOOR_EN, TITLE6_INTRO_EN].join("\n")).not.toMatch(stale);
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name)) sources.push(path);
      }
    };
    for (const dir of ["app", "components", "lib"]) walk(dir);
    expect(sources.filter((path) => stale.test(readFileSync(path, "utf8")))).toEqual([]);
  });
});
