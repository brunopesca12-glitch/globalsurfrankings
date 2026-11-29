import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import { PtAbout, PtFaq, PtHome, PtJudges, PtPrivacy, PtRules, PtSponsors, PtSurfers, PtTerms } from "@/components/pt/Pages";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const BANNED = /quórum|câmara|painel|mediana|prêmio|premiação|seis modalidades|\b7[\s-]*juízes?\b|partners@|sponsors@|parcerias@/i;

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

describe("Portuguese public pages", () => {
  const pages = [
    html(createElement(PtHome)),
    html(createElement(PtSponsors)),
    html(createElement(PtJudges)),
    html(createElement(PtSurfers)),
    html(createElement(PtRules)),
    html(createElement(PtFaq)),
    html(createElement(PtAbout)),
    html(createElement(PtTerms)),
    html(createElement(PtPrivacy)),
  ];

  it("keeps the banned judging and prize words off every Portuguese page", () => {
    for (const page of pages) {
      expect(page).not.toMatch(BANNED);
      expect(page).not.toContain("<div hidden");
    }
  });

  it("opens with the definition, the language stays switchable, and the legal pages show the draft notice", () => {
    expect(pages[0]).toContain("A GSR é o ranking mundial semanal do surfe por envio de vídeo.");
    expect(pages[0]).toContain("Best Tube");
    expect(pages[0]).not.toMatch(/seis modalidades/);
    expect(pages[2]).toContain("As candidaturas de juiz serão anunciadas nesta página.");
    expect(pages[2]).not.toMatch(/13 a 17/);
    const notice = "Minuta — em revisão jurídica; versão final antes do lançamento";
    const terms = pages[7];
    const privacy = pages[8];
    expect(terms.indexOf(notice)).toBeGreaterThanOrEqual(0);
    expect(terms.indexOf(notice)).toBeLessThan(terms.indexOf("<h1"));
    expect(privacy.indexOf(notice)).toBeLessThan(privacy.indexOf("<h1"));
    expect(privacy).toContain("{{CONTROLADOR_NOME}}");
    expect(privacy).toContain("art. 33");
    expect(privacy).toContain("nome do responsável");
    expect(privacy).toContain("vínculo");
    expect(privacy).toContain("Divisão de gênero e país");
    expect(pages[3]).toContain("arquivo original da câmera, inteiro, sem cortes");
    expect(pages[4]).toContain("arquivo original da câmera, inteiro, sem cortes");
    const enTerms = html(createElement(TermsPage));
    const enPrivacy = html(createElement(PrivacyPage));
    const headings = (markup: string) => markup.match(/<h2\b/g)?.length ?? 0;
    expect(headings(terms)).toBe(headings(enTerms));
    expect(headings(privacy)).toBe(headings(enPrivacy));
    expect(enPrivacy.indexOf("Draft — under legal review; final version before launch")).toBeLessThan(enPrivacy.indexOf("<h1"));
    expect(enPrivacy).toContain("the relationship");
  });

  it("stores the Portuguese source without DEV notes", () => {
    const dir = "content/pt";
    const files = readdirSync(dir).filter((name) => name.endsWith(".md"));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const name of files) {
      expect(readFileSync(join(dir, name), "utf8"), name).not.toMatch(/DEV/);
    }
  });
});
