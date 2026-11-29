import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { AUDIENCE_LINKS, FOOTER_LINKS, HEADER_LINKS, PARTNER_EMAIL, staticSitemapPaths } from "@/lib/public-site";
import { longDate, PRESEASON, SEASON_ONE } from "@/lib/seasons";
import FaqPage from "@/app/faq/page";
import JudgesPage from "@/app/judges/page";
import SponsorsPage from "@/app/sponsors/page";
import SurfersPage from "@/app/surfers/page";
import { Footer } from "@/components/Footer";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

const COMPANY = /youtube|instagram|tiktok|facebook|vimeo|vercel|neon|resend|whatsapp|solana|ethereum|stripe/i;
const ABSENT = /prize money|purse|judge fee|judge pay|to be announced|no appeal|the verdict is final|a published place is not corrected|presenter|keyed pair|category ranking|mint season|until a sponsor is affixed|\b7[\s-]*judges?\b|quorum of 7|7 distinct|7-judge/i;

function expectPublic(page: string) {
  expect(page.toLowerCase()).not.toContain("discipline");
  expect(page).not.toMatch(COMPANY);
  expect(page).not.toMatch(/US\$|\$\d/);
  expect(page).not.toMatch(ABSENT);
  expect(page).not.toContain("{{OPERADOR}}");
  expect(page).not.toMatch(/\bLTDA\b|\bInc\./);
  expect(page).toContain('href="/terms"');
  expect(page).toContain('href="/privacy"');
  expect(page).toContain("modality");
}

describe("public audience pages", () => {
  const sponsors = html(createElement(SponsorsPage));
  const surfers = html(createElement(SurfersPage));
  const judges = html(createElement(JudgesPage));
  const faq = html(createElement(FaqPage));
  const footer = html(createElement(Footer));

  it("renders sponsors, surfers, judges, and the FAQ", () => {
    expect(sponsors).toContain("Sponsors");
    expect(surfers).toContain("Surfers");
    expect(judges).toContain("Judges");
    expect(faq).toContain("FAQ");
    for (const page of [sponsors, surfers, judges, faq]) expectPublic(page);
  });

  it("states the season, the preseason, and Monday at 12:00 São Paulo time", () => {
    for (const page of [sponsors, faq]) {
      expect(page).toContain(longDate(PRESEASON.startsOn));
      expect(page).toContain(longDate(PRESEASON.endsOn));
      expect(page).toContain(longDate(SEASON_ONE.startsOn));
      expect(page).toContain(longDate(SEASON_ONE.endsOn));
      expect(page).toContain("12:00 São Paulo time");
    }
    expect(sponsors).toContain("do not count");
    expect(faq).toContain("do not count");
  });

  it("prints the partner address as text and keeps the interest form off", () => {
    expect(PARTNER_EMAIL).toBe("partners@gsr.surf");
    expect(sponsors).toContain(PARTNER_EMAIL);
    expect(sponsors).toContain("expression of interest");
    expect(sponsors).toContain("not open yet");
    expect(sponsors).not.toContain("<form");
    expect(sponsors).not.toContain("mailto:");
    expect(sponsors).not.toContain("sponsors@gsr.surf");
    expect(faq).toContain(PARTNER_EMAIL);
    expect(faq).toContain("not open yet");
    expect(faq).not.toContain("sponsors@gsr.surf");
    expect(sponsors).toContain("privacy@gsr.surf");
  });

  it("tells a surfer how entry, age, identity, verdicts, and receipts work", () => {
    expect(surfers).toContain("raw, unpublished");
    expect(surfers).toContain("best 10");
    expect(surfers).toContain(longDate(SEASON_ONE.ageAsOf));
    expect(surfers).toContain("Ages 13 to 17");
    expect(surfers).toContain("Under 13");
    expect(surfers).toContain("pseudonym");
    expect(surfers).toContain("no KYC");
    expect(surfers).toContain("Biggest Paddle-In Wave");
    expect(surfers).toContain("Paddle-in only");
    expect(surfers).toContain("18");
    expect(surfers).toContain("published in the Regulation");
    expect(surfers).toContain("vision model");
    expect(surfers).toContain("may be asked to place waves");
    expect(surfers).toContain("Sunday 21:00");
    expect(surfers).toContain("receipt");
    expect(surfers).toContain('href="/verify"');
    expect(faq).toContain("no KYC");
    expect(faq).toContain("best 10");
    expect(faq).toContain("published in the Regulation");
  });

  it("tells a judge the panel rules live in the Regulation", () => {
    expect(judges).toContain("which one goes higher");
    expect(judges).toContain("Regulation");
    expect(judges).toContain("Monday host");
    expect(judges).not.toContain("streak");
    expect(judges).not.toContain("8 ballots");
    expect(judges).not.toContain("weekly queue");
    for (const level of EYE_LEVEL_FLOORS) {
      expect(judges).toContain(level.name);
      expect(judges).toContain(String(level.min));
    }
    expect(faq).toContain("Regulation");
    expect(faq).toContain("Monday host");
    expect(faq).toContain("Shorebreak");
    expect(faq).toContain("Golden Eye");
    expect(faq).not.toContain("on every one of these pages");
  });

  it("links the pages from the header, the footer, and the sitemap", () => {
    for (const link of AUDIENCE_LINKS) {
      expect(HEADER_LINKS.map((item) => item.href)).toContain(link.href);
      expect(footer).toContain(`href="${link.href}"`);
      expect(FOOTER_LINKS.map((item) => item.href)).toContain(link.href);
      expect(staticSitemapPaths([])).toContain(link.href);
    }
    expect(footer).toContain('href="/terms"');
    expect(footer).toContain('href="/privacy"');
    expect(footer).toContain("GSR™");
    expect(footer).toContain("Global Surf Rankings™");
    expect(footer).toContain("Independent surf circuit, not affiliated with any league or governing body.");
    expect(footer).not.toContain("{{OPERADOR}}");
    expect(staticSitemapPaths(["/board/best-tube"])).toContain("/board/best-tube");
  });

  it("keeps the site header above the home duel", () => {
    const header = readFileSync("components/Header.tsx", "utf8");
    const duel = readFileSync("components/DuelStage.tsx", "utf8");
    expect(header).toContain("sticky top-0 z-40");
    expect(duel).toContain("fixed inset-0 z-30 flex flex-col bg-[#07161c]");
    const guest = duel.slice(duel.indexOf("export function GuestEye"));
    expect(guest).not.toContain("z-50");
  });
});
