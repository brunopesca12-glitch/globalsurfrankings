import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RankingsSection } from "@/components/RankingsSection";
import { PtRules, PtSponsors } from "@/components/pt/Pages";
import { SponsorsView } from "@/components/SponsorsView";
import { ART16_MINOR_PT } from "@/lib/art16";
import { preseasonStagingLabel } from "@/lib/staging-ranking-view";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/sponsors" }));

const sample = { entryId: "cmxsample0001", slug: "joao-vasques", original: "/media/entries/cmxsample0001" };

function seatTitle(page: string, id: string): string {
  const at = page.indexOf(`data-testid="sponsor-seat-${id}"`);
  const h3 = page.slice(at).match(/<h3[^>]*>([^<]+)<\/h3>/);
  return h3?.[1] ?? "";
}

describe("public copy fixes", () => {
  const saved = { flag: process.env.GSR_STAGING_RANKING_SEASON_ZERO, vercel: process.env.VERCEL_ENV };

  afterEach(() => {
    if (saved.flag == null) delete process.env.GSR_STAGING_RANKING_SEASON_ZERO;
    else process.env.GSR_STAGING_RANKING_SEASON_ZERO = saved.flag;
    if (saved.vercel == null) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved.vercel;
  });

  it("opens the official Art. 16 without the internal note, and shows Kai's Portuguese summary", () => {
    const file = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md");
    const blob = createHash("sha1").update(`blob ${file.length}\0`).update(file).digest("hex");
    expect(blob).toBe("ed7907b1e60acc67ea250e6511ffc29f671ee4c2");
    expect(file.toString("utf8")).toContain(
      "A judge under 18 never appears by name: their opened ballot is shown in the public log under a non-identifying judge code, with its full content, so the ranking stays auditable without exposing the minor.",
    );
    expect(file.toString("utf8")).not.toContain("(Bruno, 16/12 14:18)");
    const rules = renderToStaticMarkup(createElement(PtRules));
    const summary = rules.slice(0, rules.indexOf('data-testid="official-constitution"'));
    expect(summary).toContain(ART16_MINOR_PT);
    expect(summary).not.toContain("(Bruno, 16/12 14:18)");
  });

  it("translates the Portuguese sponsorship caption and the one English seat card title", () => {
    const en = renderToStaticMarkup(createElement(SponsorsView, { samples: [sample] }));
    const pt = renderToStaticMarkup(createElement(PtSponsors, { samples: [sample] }));
    expect(seatTitle(en, "founding")).toBe("Founding Presenter");
    expect(seatTitle(pt, "founding")).toBe("Apresentador fundador");
    expect(seatTitle(pt, "modality")).toBe("Apresentador da modalidade");
    expect(seatTitle(pt, "subranking")).toBe("Patrocinador de sub-ranking");
    expect(pt).toContain('title="Como funciona o patrocínio"');
    expect(en).toContain('title="How Sponsorship Works"');
  });

  it("uses Portuguese seat titles on /pt/sponsors and drops the English role names", () => {
    const page = renderToStaticMarkup(createElement(PtSponsors, { samples: [sample] }));
    const copy = `${page}\n${readFileSync("app/pt/sponsors/page.tsx", "utf8")}`;
    expect(copy).not.toMatch(/presenter da modalidade|modality sponsor|founding presenter/i);
    expect(copy).not.toMatch(/\bPresenter\b|\bSponsor\b/);
    expect(copy).toContain("Apresentador fundador");
    expect(copy).toContain("Apresentador da modalidade");
    expect(copy).toContain("Patrocinador de sub-ranking");
  });

  it("joins the week sentence and names the founding season in Portuguese on /pt/sponsors", () => {
    const page = renderToStaticMarkup(createElement(PtSponsors, { samples: [sample] }));
    expect(page).toContain("A semana corre e as inscrições fecham na sexta");
    expect(page).not.toContain("A semana corre as inscrições fecham na sexta");
    expect(page).toContain("Temporada Fundadora");
    expect(page).not.toContain("Founding Season");
    expect(page).toContain("World&#x27;s Best Surfer");
  });

  it("labels the home rankings pill in English on the English home and in Portuguese on the Portuguese home", () => {
    process.env.GSR_STAGING_RANKING_SEASON_ZERO = "1";
    delete process.env.VERCEL_ENV;
    const en = renderToStaticMarkup(createElement(RankingsSection, { locale: "en", editions: new Map(), basePath: "/" }));
    const pt = renderToStaticMarkup(createElement(RankingsSection, { locale: "pt", editions: new Map(), basePath: "/pt" }));
    expect(preseasonStagingLabel("en")).toBe("Preseason · staging");
    expect(preseasonStagingLabel("pt")).toBe("Pré-temporada · staging");
    expect(en).toContain("Preseason · staging");
    expect(en).not.toContain("Pré-temporada · staging");
    expect(pt).toContain("Pré-temporada · staging");
    expect(pt).not.toContain("Preseason · staging");
  });
});
