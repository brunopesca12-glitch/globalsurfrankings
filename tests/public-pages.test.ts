import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { isCalibrationSlot } from "@/lib/calibration";
import { EYE_LEVEL_FLOORS } from "@/lib/eye";
import { AUDIENCE_LINKS, FOOTER_LINKS, HEADER_LINKS, SPONSOR_EMAIL, staticSitemapPaths } from "@/lib/public-site";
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

function expectPublic(page: string) {
  expect(page.toLowerCase()).not.toContain("discipline");
  expect(page).not.toMatch(COMPANY);
  expect(page).not.toMatch(/US\$|\$\d/);
  expect(page).toContain("to be announced");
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
    expect(surfers).toContain("no appeal");
    expect(surfers).toContain("receipt");
    expect(surfers).toContain('href="/verify"');
    expect(faq).toContain("no KYC");
    expect(faq).toContain("best 10");
    expect(faq).toContain("no appeal");
  });

  it("tells a judge how a seat, calibration, the eye, quorum, and conduct work", () => {
    expect(isCalibrationSlot(3)).toBe(true);
    expect(isCalibrationSlot(0)).toBe(false);
    expect(judges).toContain("One card in every four");
    expect(judges).toContain("Chamber of Champions");
    expect(judges).toContain("Presenter");
    expect(judges).toContain("no appeal");
    expect(judges).toContain("7");
    expect(judges).toContain("to be announced");
    for (const level of EYE_LEVEL_FLOORS) {
      expect(judges).toContain(level.name);
      expect(judges).toContain(String(level.min));
    }
    expect(faq).toContain("Presenter");
    expect(faq).toContain("Shorebreak");
    expect(faq).toContain("Golden Eye");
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
    expect(sponsors).toContain(`mailto:${SPONSOR_EMAIL}`);
    expect(staticSitemapPaths(["/board/best-tube"])).toContain("/board/best-tube");
  });
});
