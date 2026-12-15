import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ConstitutionPage from "@/app/constitution/page";
import VerifyPage from "@/app/verify/page";
import FaqPage from "@/app/faq/page";
import PtConstitutionPage from "@/app/pt/constitution/page";
import RulesPage from "@/app/rules/page";
import { PtFaq, PtRules } from "@/components/pt/Pages";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

describe("contest notice", () => {
  it("adds the English contest section without removing the standing sentence", () => {
    const rules = html(createElement(RulesPage));
    const place = rules.indexOf("Place, then points");
    const contest = rules.indexOf("How to contest a result");
    const points = rules.indexOf(">Points<");
    expect(place).toBeGreaterThan(-1);
    expect(place).toBeLessThan(contest);
    expect(contest).toBeLessThan(points);
    expect(rules).not.toContain("How a result stands will be published here before the season opens.");
    expect(rules.replace(/&#x27;/g, "'")).toContain("You cannot appeal a place because you disagree with where a wave sits in a judge's list.");
    expect(rules).toContain("You then have seven days to write a defense at /account/defense, also linked from your profile.");
    expect(rules).toContain("A published place is not re-judged.");
  });

  it("adds the Portuguese contest section without removing the standing sentence", () => {
    const rules = html(createElement(PtRules));
    const place = rules.indexOf("Lugar, depois pontos");
    const contest = rules.indexOf("Como contestar um resultado");
    const points = rules.indexOf(">Pontos<");
    expect(place).toBeGreaterThan(-1);
    expect(place).toBeLessThan(contest);
    expect(contest).toBeLessThan(points);
    expect(rules).not.toContain("Como um resultado se confirma será publicado aqui antes da abertura da temporada.");
    expect(rules).toContain("Não cabe recurso contra um lugar porque você discorda de onde uma onda ficou na lista de um juiz.");
    expect(rules).toContain("Uma penalidade sem registro não vale.");
  });

  it("adds the English FAQ item and replaces only the conduct answer", () => {
    const faq = html(createElement(FaqPage));
    const verdict = faq.indexOf("When is the verdict?");
    const contest = faq.indexOf("Can I contest a result?");
    const receipt = faq.indexOf("What is a receipt?");
    expect(verdict).toBeLessThan(contest);
    expect(contest).toBeLessThan(receipt);
    expect(faq).toContain("The longer explanation is in ");
    expect(faq).toContain(">the Rules</a>.");
    expect(faq).toContain(
      "If a review is opened, the surfer has seven days to write a defense at /account/defense. A published ranking is not changed there.",
    );
    expect(faq).not.toContain("The surfer can write a defense.");
  });

  it("adds the Portuguese FAQ sentences and keeps the judge paragraph around them", () => {
    const faq = html(createElement(PtFaq));
    expect(faq).toContain("O código não é o nome do juiz. Você não pode recorrer de um lugar de segunda");
    expect(faq).toContain("A explicação mais longa está nas Regras.");
    expect(faq).toContain(
      "Uma denúncia de que uma onda não é da temporada corrente não é prova. Se um exame for aberto, o surfista tem sete dias para escrever uma defesa em /account/defense. O ranking publicado não é alterado ali.",
    );
    expect(faq).toContain("Quando as duas partes existem");
    expect(faq).not.toContain("O surfista pode escrever uma defesa.");
  });

  it("shows the constitution notice in both languages and does not publish the constitution", () => {
    const en = html(createElement(ConstitutionPage));
    const pt = html(createElement(PtConstitutionPage));
    expect(en).toContain("The public version will be Version 1.");
    expect(en).not.toContain("23 December 2026");
    expect(en).not.toContain("pre-publication corrections");
    expect(pt).toContain("A versão pública será a Versão 1.");
    expect(pt).not.toContain("23 de dezembro de 2026");
    expect(pt).not.toContain("correções pré-publicação");
    expect(html(createElement(VerifyPage))).toContain(
      "We may anchor it publicly later; until then the hash is published here.",
    );
    expect(html(createElement(VerifyPage))).not.toContain("anchored later");
    expect(readFileSync("app/waves/[id]/receipt/page.tsx", "utf8")).toContain(
      "We may anchor it publicly later; until then the hash is published here.",
    );
    expect(readFileSync("app/waves/[id]/receipt/page.tsx", "utf8")).not.toContain("anchor on a chain later");
    expect(en).toContain('href="/rules"');
    expect(en).not.toContain('href="/documentos"');
    expect(pt).not.toContain('href="/documentos"');
    expect(en).toContain(">Rules</a>.");
    expect(pt).toContain("em 1º de janeiro de 2027.");
    expect(pt).toContain('href="/pt/rules"');
    expect(pt).toContain(">Regras</a>.");
    expect(en).not.toMatch(/Art\.|Título VIII|privacy@/i);
    expect(pt).not.toMatch(/Art\.|Título VIII|privacy@/i);
  });
});
