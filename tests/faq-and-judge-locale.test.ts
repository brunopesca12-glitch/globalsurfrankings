import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FaqPage from "@/app/faq/page";
import { PtFaq } from "@/components/pt/Pages";
import { judgeHomeRedirect } from "@/lib/judge-home-redirect";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const PT_WEEK =
  "As inscrições fecham na sexta às 23:59 (UTC−03). Uma onda enviada depois disso entra na semana seguinte. O julgamento fecha no domingo às 23:59 (UTC−03).";

describe("FAQ answers", () => {
  it("shows the answers open in English and Portuguese", () => {
    const en = renderToStaticMarkup(createElement(FaqPage));
    const pt = renderToStaticMarkup(createElement(PtFaq));
    const details = en.match(/<details\b[^>]*>/g) ?? [];
    expect(details.length).toBeGreaterThan(0);
    expect(details.every((tag) => /\bopen(?:=|"|\s|>)/.test(tag))).toBe(true);
    expect(en).toContain("Submissions close on Friday at 23:59 UTC−03.");
    expect(pt).toContain(PT_WEEK);
    expect(pt).not.toContain("A semana corre");
    expect(pt).not.toContain("<details");
  });
});

describe("judge home redirect", () => {
  it("keeps a Portuguese visit on /pt/judge/ballot", () => {
    expect(judgeHomeRedirect("pt")).toBe("/pt/judge/ballot");
    expect(judgeHomeRedirect("en")).toBe("/judge/ballot");
    const page = readFileSync("app/judge/page.tsx", "utf8");
    expect(page).toContain("redirect(judgeHomeRedirect(locale))");
  });
});
