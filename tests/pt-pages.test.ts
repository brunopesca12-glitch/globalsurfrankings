import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FaqPage from "@/app/faq/page";
import { HomeExplainer } from "@/components/HomeExplainer";
import { JudgesGuide as JudgesPage } from "@/components/JudgesGuide";
import PrivacyPage from "@/app/privacy/page";
import RulesPage from "@/app/rules/page";
import { SponsorsView as SponsorsPage } from "@/components/SponsorsView";
import { SurfersGuide as SurfersPage } from "@/components/SurfersGuide";
import TermsPage from "@/app/terms/page";
import { copy, portugueseStrings } from "@/lib/i18n";
import { weekCloseSentence } from "@/lib/week-close-copy";
import { chooseVisitLocale } from "@/lib/locale-path";
import nextConfig from "@/next.config";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

vi.mock("@/app/actions/feed", () => ({
  answerGuestDuel: async () => null,
  setVoteConfidence: async () => false,
  voteCalibration: async () => ({ ok: false }),
  voteLive: async () => ({ ok: false }),
  voteSeat: async () => ({ ok: false }),
}));

vi.mock("@/app/actions/review", () => ({
  flagPublished: async () => ({ error: null, sent: false }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const BANNED = /quórum|câmara|painel|mediana|prêmio|premiação|seis modalidades|\b7[\s-]*juízes?\b|partners@|sponsors@|parcerias@/i;

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

describe("English-only public surfaces", () => {
  const pages = [
    html(createElement(HomeExplainer, { signedIn: false })),
    html(createElement(SponsorsPage)),
    html(createElement(JudgesPage)),
    html(createElement(SurfersPage)),
    html(createElement(RulesPage)),
    html(createElement(FaqPage)),
    html(createElement(TermsPage)),
    html(createElement(PrivacyPage)),
  ];

  it("keeps the banned judging and prize words off every English page", () => {
    for (const page of pages) {
      expect(page).not.toMatch(BANNED);
      expect(page).not.toContain("<div hidden");
    }
  });

  it("redirects every /pt URL to the English twin and keeps the query string", async () => {
    expect(chooseVisitLocale({ pathname: "/pt", search: "?division=OPEN_M" })).toEqual({
      locale: "en",
      setCookie: "en",
      redirectTo: "/?division=OPEN_M",
    });
    expect(chooseVisitLocale({ pathname: "/pt/rules", search: "?x=1" }).redirectTo).toBe("/rules?x=1");
    expect(chooseVisitLocale({ pathname: "/pt/athlete/kai-pool" }).redirectTo).toBe("/athlete/kai-pool");
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: "/pt", destination: "/", statusCode: 308 }),
        expect.objectContaining({ source: "/pt/:path*", destination: "/:path*", statusCode: 308 }),
      ]),
    );
    expect(readFileSync("middleware.ts", "utf8")).toContain("NextResponse.redirect(url, 308)");
    expect(readFileSync("components/Header.tsx", "utf8")).not.toContain("<LocaleSwitch");
    expect(readFileSync("components/Footer.tsx", "utf8")).not.toContain("PT");
  });

  it("keeps English copy, UTC clocks, and the official tagline", () => {
    const blob = pages.join("\n");
    expect(blob).toContain("Friday at 23:59 UTC");
    expect(blob).toContain("12:00 UTC");
    expect(blob).not.toContain("UTC−03");
    expect(blob).not.toContain("UTC-03");
    expect(blob).not.toContain("rabeada");
    expect(blob).not.toContain("The best surfer wins.");
    expect(readFileSync("app/layout.tsx", "utf8")).toContain("The best wave wins.");
    expect(weekCloseSentence("en")).toContain("Friday at 23:59 UTC");
    expect(copy("en").keySet).toBe("The answer key is still being set.");
    expect(pages[4]).toContain("burn");
    expect(pages[4]).toContain("conflict of interest");
    expect(pages[4]).not.toContain("do not recuse");
  });

  it("keeps banned words out of leftover Portuguese interface strings", () => {
    for (const line of portugueseStrings()) expect(line).not.toMatch(BANNED);
  });
});
