import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FaqPage from "@/app/faq/page";
import { PtFaq } from "@/components/pt/Pages";
import { judgeHomeRedirect, judgeSectionRedirect, judgeWelcomeRedirect } from "@/lib/judge-home-redirect";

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
    expect(page).toContain("JudgeDesk");
    expect(page).toContain("JudgeDoor");
  });
});

describe("welcome and ballot keep the Portuguese locale", () => {
  it("sends a PT visit to /pt/judge/welcome and then /pt/judge/ballot", () => {
    expect(judgeWelcomeRedirect("pt")).toBe("/pt/judge/welcome");
    expect(judgeWelcomeRedirect("en")).toBe("/judge/welcome");
    expect(judgeSectionRedirect("pt")).toBe("/pt/judge");
    expect(judgeSectionRedirect("en")).toBe("/judge");
    // Kai 05/12 21:14: the welcome screen no longer blocks. It only forwards to the ballot, locale kept.
    const welcome = readFileSync("app/judge/welcome/page.tsx", "utf8");
    expect(welcome).toContain("redirect(judgeHomeRedirect(await getLocale()))");
    expect(welcome).not.toContain("finishOnboarding");
    const ballot = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(ballot).not.toContain("judgeWelcomeRedirect");
    expect(ballot).toContain("judgeSectionRedirect(locale)");
    expect(ballot).not.toContain('redirect("/judge/welcome")');
    const action = readFileSync("app/actions/judge-home.ts", "utf8");
    expect(action).toContain("judgeHomeRedirect(locale)");
    expect(action).toContain("judgeSectionRedirect(locale)");
    expect(action).toContain('next === "/pt/judge/ballot"');
    expect(action).not.toContain('redirect(next === "/judge/ballot" ? "/judge/ballot" : "/judge")');
  });
});
