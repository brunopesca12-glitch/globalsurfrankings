import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AboutManifesto, showPrivateRulesLine, PUBLIC_REPO_URL } from "@/components/AboutManifesto";
import { COMPETITOR_RAIL_BPS, JUDGE_RAIL_BPS, PLATFORM_RAIL_BPS, SURFER_RAIL_BPS } from "@/lib/constitution";
import { HEADER_LINKS, FOOTER_LINKS } from "@/lib/public-site";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

describe("/about manifesto (Bruno 09/12 10:16–10:18)", () => {
  const en = renderToStaticMarkup(createElement(AboutManifesto, { locale: "en" }));
  const pt = renderToStaticMarkup(createElement(AboutManifesto, { locale: "pt" }));

  it("states 84% = 78% + 6% and 16% for the house, from the constitution constants", () => {
    expect(COMPETITOR_RAIL_BPS + JUDGE_RAIL_BPS).toBe(SURFER_RAIL_BPS);
    expect(SURFER_RAIL_BPS + PLATFORM_RAIL_BPS).toBe(10_000);
    for (const n of ["84%", "78%", "6%", "16%"]) {
      expect(en).toContain(n);
      expect(pt).toContain(n);
    }
    expect(en).toContain("Global Surf Rankings");
    expect(en).not.toMatch(/Global Self-Rankings/i);
  });

  it("links the public code and the documentation (Open Execution) without a draft stamp or the internal desk note", () => {
    expect(en).toContain(`href="${PUBLIC_REPO_URL}"`);
    expect(en).toContain("Documentation");
    expect(en).toContain("Open Execution");
    expect(en).not.toContain('data-testid="draft-tag"');
    expect(pt).not.toContain('data-testid="draft-tag"');
    expect(en).not.toContain("Goes live only together with the move of the desk rules");
    expect(pt).not.toContain("Só vai ao ar junto com a mudança das regras da mesa");
  });

  it("has no founder: no name, photo or bio", () => {
    // The repository address carries the GitHub account name; the visible text names no one.
    for (const page of [en, pt]) {
      expect(page.replaceAll(PUBLIC_REPO_URL, "")).not.toMatch(/founder|fundador|Bruno|Pesca|<img/i);
    }
  });

  it("highlights the public × private line, never in production before the desk rules go private", () => {
    expect(en).toContain('data-testid="about-private-rules"');
    expect(en).toContain("#ffe94d");
    expect(en).not.toMatch(/never (been )?public/i);
    expect(showPrivateRulesLine({ VERCEL_ENV: "production" })).toBe(false);
    expect(showPrivateRulesLine({ VERCEL_ENV: "production", GSR_DESK_RULES: "{}" })).toBe(true);
    expect(showPrivateRulesLine({ VERCEL_ENV: "preview" })).toBe(true);
  });

  it("menu How It Works opens /how-it-works; About stays in the footer", () => {
    expect(HEADER_LINKS.find((l) => l.label === "The league")?.href).toBe("/league");
    expect(FOOTER_LINKS.find((l) => l.href === "/how-it-works")?.label).toBe("How it works");
    expect(FOOTER_LINKS.find((l) => l.label === "About")?.href).toBe("/about");
  });
});
