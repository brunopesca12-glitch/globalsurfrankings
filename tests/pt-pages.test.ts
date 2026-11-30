import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AboutPage from "@/app/about/page";
import FaqPage from "@/app/faq/page";
import { HomeExplainer } from "@/components/HomeExplainer";
import JudgesPage from "@/app/judges/page";
import PrivacyPage from "@/app/privacy/page";
import RulesPage from "@/app/rules/page";
import SponsorsPage from "@/app/sponsors/page";
import SurfersPage from "@/app/surfers/page";
import TermsPage from "@/app/terms/page";
import { PtAbout, PtFaq, PtHome, PtJudges, PtPrivacy, PtRules, PtSponsors, PtSurfers, PtTerms } from "@/components/pt/Pages";
import { portugueseStrings } from "@/lib/i18n";
import { portugueseSignUpDescription } from "@/lib/sign-up-meta";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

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
    expect(pages[0]).toContain("Melhor Tubo");
    expect(pages[0]).toContain("entrar e enviar a onda é gratuito.");
    expect(pages[0]).not.toContain("A inscrição é gratuita.");
    expect(pages[0]).toContain("Uma modalidade é");
    expect(pages[0]).not.toMatch(/seis modalidades/);
    expect(pages[2]).toContain("As candidaturas de juiz serão anunciadas nesta página.");
    expect(pages[2]).toContain("conluio");
    expect(pages[1]).toContain("A partir dos 18 anos");
    expect(pages[1]).not.toMatch(/13 anos|De 13 a 17|Menores de 13/);
    expect(pages[1]).toContain("Onde a marca aparece");
    expect(pages[1]).not.toContain("A visibilidade");
    expect(pages[1]).toContain("Contratos de patrocínio só serão firmados com a empresa a ser constituída.");
    expect(pages[1]).not.toContain("selo Founding Season");
    expect(pages[0]).toContain("A idade mínima na plataforma é 18 anos");
    expect(pages[0]).not.toContain("selo Founding Season");
    expect(pages[4]).toContain("outras modalidades e outras divisões");
    expect(pages[4]).toContain("equipe (crew)");
    expect(pages[7]).toContain("equipe (crew)");
    expect(pages[2]).toContain("equipe (crew)");
    expect(pages[2]).toContain("colega de clube");
    expect(pages[8]).toContain("cada vídeo daquele conjunto");
    expect(pages[8]).not.toContain("clipe mais curto");
    expect(readFileSync("content/pt/home_PT.md", "utf8")).not.toContain("selo Founding Season");
    expect(readFileSync("content/pt/home_PT.md", "utf8")).toContain("A idade mínima na plataforma é 18 anos");
    expect(pages[3]).toContain("Menores de 18 não criam conta");
    expect(pages[5]).toContain("Menores de 18 não criam conta");
    expect(pages[2]).toContain("outras modalidades e outras divisões");
    expect(pages[8]).toContain("gsr-w-");
    expect(pages[8]).toContain("No máximo 40");
    expect(pages[8]).toContain("gsr-watch, é apagado");
    expect(pages[8]).not.toContain("vídeo de um menor");
    expect(pages[8]).not.toContain("conta do menor");
    expect(pages[8]).not.toContain(">Crianças<");
    expect(pages[3]).not.toContain("vídeo de um menor");
    expect(portugueseSignUpDescription()).toContain("18 anos ou mais");
    expect(portugueseSignUpDescription()).not.toContain("De 13 a 17");
    expect(pages[8]).toContain("A espera é de 10 segundos");
    expect(pages[8]).not.toContain("duração do arquivo é usada");
    expect(pages[8]).toContain("2 horas");
    expect(readFileSync("content/pt/patrocinador_PT.md", "utf8")).toContain("Onde a marca aparece");
    expect(readFileSync("content/pt/patrocinador_PT.md", "utf8")).not.toContain("A visibilidade");
    expect(pages[1]).toContain("Uma modalidade é");
    expect(pages[1]).toContain("O canal de parcerias será anunciado nesta página.");
    expect(pages[1]).not.toContain("<form");
    expect(pages[1]).not.toContain(">Enviar<");
    expect(pages[4]).toContain("O primeiro marca 100");
    expect(pages[5]).toContain("apenas informativo, ainda sem oferta nem canal de contato");
    expect(pages[2]).not.toMatch(/13 a 17/);
    const notice = "Minuta — em revisão jurídica; versão final antes do lançamento";
    const terms = pages[7];
    const privacy = pages[8];
    expect(terms.indexOf(notice)).toBeGreaterThanOrEqual(0);
    expect(terms.indexOf(notice)).toBeLessThan(terms.indexOf("<h1"));
    expect(privacy.indexOf(notice)).toBeLessThan(privacy.indexOf("<h1"));
    expect(privacy).toContain("{{CONTROLADOR_NOME}}");
    expect(privacy).toContain("art. 33");
    expect(privacy).toContain("Você precisa ter 18 anos ou mais");
    expect(privacy).toContain("Divisão de gênero e país");
    const privacySource = readFileSync("components/pt/Pages.tsx", "utf8");
    expect(privacySource).toContain("nome do responsável");
    expect(privacySource).toContain("vínculo");
    expect(pages[3]).toContain("arquivo original da câmera, inteiro, sem cortes");
    expect(pages[4]).toContain("arquivo original da câmera, inteiro, sem cortes");
    const enTerms = html(createElement(TermsPage));
    const enPrivacy = html(createElement(PrivacyPage));
    const headings = (markup: string) => markup.match(/<h2\b/g)?.length ?? 0;
    expect(headings(terms)).toBe(headings(enTerms));
    expect(headings(privacy)).toBe(headings(enPrivacy));
    expect(enPrivacy.indexOf("Draft — under legal review; final version before launch")).toBeLessThan(enPrivacy.indexOf("<h1"));
    expect(enPrivacy).toContain("You must be 18 or older");
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain("the relationship");
  });

  it("keeps each Portuguese page at least 70 percent as long as English", async () => {
    const words = (markup: string) =>
      markup
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z#0-9]+;/gi, " ")
        .split(/\s+/)
        .filter(Boolean).length;
    const pairs: [string, ReactNode, ReactNode][] = [
      ["home", createElement(PtHome), createElement(HomeExplainer, { signedIn: false })],
      ["sponsors", createElement(PtSponsors), createElement(SponsorsPage)],
      ["judges", createElement(PtJudges), createElement(JudgesPage)],
      ["surfers", createElement(PtSurfers), createElement(SurfersPage)],
      ["rules", createElement(PtRules), createElement(RulesPage)],
      ["faq", createElement(PtFaq), createElement(FaqPage)],
      ["about", createElement(PtAbout), await AboutPage()],
      ["terms", createElement(PtTerms), createElement(TermsPage)],
      ["privacy", createElement(PtPrivacy), createElement(PrivacyPage)],
    ];
    for (const [name, pt, en] of pairs) {
      const ptWords = words(html(pt));
      const enWords = words(html(en));
      expect(ptWords, name).toBeGreaterThanOrEqual(Math.floor(enWords * 0.7));
    }
  });

  it("follows the age floor in the Portuguese sign-up description", async () => {
    const saved = process.env.GSR_MIN_AGE;
    process.env.GSR_MIN_AGE = "13";
    const open = portugueseSignUpDescription();
    expect(open).toContain("De 13 a 17");
    expect(open).not.toContain("18 anos ou mais");
    process.env.GSR_MIN_AGE = "18";
    const closed = portugueseSignUpDescription();
    expect(closed).toContain("É preciso ter 18 anos ou mais.");
    expect(closed).not.toContain("De 13 a 17");
    if (saved === undefined) delete process.env.GSR_MIN_AGE;
    else process.env.GSR_MIN_AGE = saved;
  });

  it("keeps banned words out of the Portuguese interface strings", () => {
    for (const line of portugueseStrings()) expect(line).not.toMatch(BANNED);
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
