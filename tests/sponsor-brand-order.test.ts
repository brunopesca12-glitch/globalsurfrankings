import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SponsorsView } from "@/components/SponsorsView";
import { TendersView } from "@/components/TendersView";
import { PtSponsors } from "@/components/pt/Pages";

vi.mock("next/navigation", () => ({ usePathname: () => "/sponsors" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

const BANNED = /valtora|ondara|halden|rolex/i;

function html(node: ReactNode): string {
  return renderToStaticMarkup(node);
}

describe("sponsors and tenders use no invented brand, and card 2 mirrors card 1", () => {
  const pages = [
    html(createElement(SponsorsView, { samples: [] })),
    html(createElement(PtSponsors, { samples: [] })),
    html(createElement(TendersView, { locale: "en" })),
    html(createElement(TendersView, { locale: "pt" })),
  ];

  it("contains none of the retired brand names", () => {
    for (const page of pages) expect(page).not.toMatch(BANNED);
  });

  it("puts card 2's envelope frames before the enveloped wave in the DOM, and keeps card 1 the other way", () => {
    for (const page of pages.slice(0, 2)) {
      const card1 = page.slice(page.indexOf('data-testid="sponsor-seat-founding"'), page.indexOf('data-testid="sponsor-seat-modality"'));
      const card2 = page.slice(page.indexOf('data-testid="sponsor-seat-modality"'), page.indexOf('data-testid="sponsor-seat-subranking"'));
      expect(card1.indexOf('data-testid="sponsor-envelope-founding"')).toBeLessThan(card1.indexOf('data-testid="sponsor-frames-founding"'));
      expect(card2.indexOf('data-testid="sponsor-frames-modality"')).toBeLessThan(card2.indexOf('data-testid="sponsor-envelope-modality"'));
      expect(card2).toContain("md:grid-cols-[1fr_1.4fr]");
      expect(card2).toContain("md:order-1");
      expect(card2).toContain("order-1 md:order-2");
      expect(card1).toContain("md:grid-cols-[1.4fr_1fr]");
      expect(card1).not.toContain("md:order-1");
    }
  });
});
