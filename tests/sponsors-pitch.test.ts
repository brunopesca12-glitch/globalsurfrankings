import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SponsorsView } from "@/components/SponsorsView";
import { PtSponsors } from "@/components/pt/Pages";

vi.mock("next/navigation", () => ({ usePathname: () => "/sponsors" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

const sample = { entryId: "cmxsample0001", slug: "joao-vasques", original: "/media/entries/cmxsample0001" };

describe("sponsors page (Bruno 09/12 10:09–10:13)", () => {
  const en = renderToStaticMarkup(createElement(SponsorsView, { samples: [sample] }));
  const pt = renderToStaticMarkup(createElement(PtSponsors, { samples: [sample] }));

  it("opens with What GSR is and the highlighted Instagram delivery line, before the three seats", () => {
    const intro = en.indexOf("What GSR is");
    const mark = en.indexOf('data-testid="sponsors-instagram"');
    expect(intro).toBeGreaterThan(-1);
    expect(mark).toBeGreaterThan(intro);
    expect(mark).toBeLessThan(en.indexOf("sponsor-seat-founding"));
    expect(en).toContain("#ffe94d");
    expect(pt).toContain("A entrega de mídia da sua marca acontece no Instagram, não aqui.");
    expect(pt).toContain(
      "O GSR.surf é o centro de compensação e de custódia da liga, o registro que valida cada onda, cada julgamento e cada ranking.",
    );
    expect(pt).not.toMatch(/clearance house|custody house|ledger/i);
    expect(en).toContain("GSR.surf is the clearance and custody house — the ledger that validates every wave, judgment and ranking.");
  });

  it("keeps 13–17 and guardians out of the opening and in the footer details", () => {
    const pitch = en.slice(0, en.indexOf('data-testid="sponsors-details"'));
    expect(pitch).not.toMatch(/13 to 17|guardian/i);
    expect(en.slice(en.indexOf('data-testid="sponsors-details"'))).toContain("same experience and the same criteria as an adult");
    expect(en).not.toContain("Under-13s cannot open an account");
    expect(pt).toContain("mesma experiência e os mesmos critérios de um adulto");
    expect(pt).not.toContain("Menores de 13 não abrem conta");
  });

  it("shows the three seats in order, each with the enveloped wave, the download button and the literal placeholders", () => {
    const order = ["founding", "modality", "subranking"].map((id) => en.indexOf(`sponsor-seat-${id}`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(en.match(/data-testid="envelope-download"/g)).toHaveLength(3);
    expect(en).toContain("/media/entries/cmxsample0001/enveloped");
    // Item 13 (Bruno 15/12 14:58): the literal placeholders are replaced by invented brand names.
    const founding = en.slice(order[0], order[1]);
    expect(founding).toContain("[YOUR BRAND]");
    expect(founding).not.toMatch(/valtora|ondara|rolex/i);
    expect(en.slice(order[1], order[2])).toContain("[YOUR BRAND]");
    expect(en.slice(order[2])).toMatch(/Pacific Line Surf Club[\s\S]*\[YOUR BRAND\]/);
    expect(en).not.toContain('data-testid="draft-tag"');
    expect(en).not.toMatch(/Rascunho/);
  });

  it("falls back to a reserved space when no enveloped wave exists", () => {
    const empty = renderToStaticMarkup(createElement(SponsorsView, { samples: [] }));
    expect(empty.match(/data-video-slot="placeholder"/g)).toHaveLength(3);
    expect(empty).not.toContain("envelope-download");
  });
});

describe("footer Sponsors highlighter (Bruno 09/12 10:07)", () => {
  it("marks only Sponsors with the yellow highlighter", async () => {
    const { readFileSync } = await import("node:fs");
    const footer = readFileSync("components/Footer.tsx", "utf8");
    expect(footer).toContain('link.href === "/sponsors"');
    expect(footer).toContain("footer-sponsors-highlight");
    expect(readFileSync("lib/highlighter.ts", "utf8")).toContain("#ffe94d");
  });
});
