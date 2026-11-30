import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AUDIENCE_LINKS, FOOTER_LINKS, HEADER_LINKS, staticSitemapPaths } from "@/lib/public-site";
import { longDate, SEASON_ONE } from "@/lib/seasons";
import FaqPage from "@/app/faq/page";
import JudgesPage from "@/app/judges/page";
import PrivacyPage from "@/app/privacy/page";
import RulesPage from "@/app/rules/page";
import SponsorsPage from "@/app/sponsors/page";
import SurfersPage from "@/app/surfers/page";
import TermsPage from "@/app/terms/page";
import { Footer } from "@/components/Footer";
import { HomeExplainer } from "@/components/HomeExplainer";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { copy } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/legal";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

const COMPANY = /youtube|instagram|tiktok|facebook|vimeo|vercel|neon|resend|whatsapp|solana|ethereum|stripe/i;
const ABSENT = /prize money|purse|judge fee|judge pay|to be announced|no appeal|the verdict is final|a published place is not corrected|keyed pair|category ranking|mint season|until a sponsor is affixed|\b7[\s-]*judges?\b|quorum of 7|7 distinct|7-judge|partners@|sponsors@/i;
const PRIZE_WORD = /\bprize\b/i;
const JUDGING_MODEL = /\b(chamber|quorum|colleges|median|desk|panel)\b|champions panel|the ranked/i;

function expectPublic(page: string) {
  expect(page.toLowerCase()).not.toContain("discipline");
  expect(page).not.toMatch(COMPANY);
  expect(page).not.toMatch(/US\$|\$\d/);
  expect(page).not.toMatch(ABSENT);
  expect(page).not.toMatch(PRIZE_WORD);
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
  let footer = "";
  beforeAll(async () => {
    footer = html(await Footer());
  });

  it("renders sponsors, surfers, judges, and the FAQ", () => {
    expect(sponsors).toContain("Sponsors");
    expect(surfers).toContain("Surfers");
    expect(judges).toContain("Judges");
    expect(faq).toContain("FAQ");
    for (const page of [sponsors, surfers, judges, faq]) expectPublic(page);
  });

  it("states the season and Monday at 12:00 São Paulo time", () => {
    expect(faq).not.toMatch(/Preseason|1 December 2026/);
    expect(faq).toContain("Season One runs from 1 January to 31 October 2027");
    expect(faq).toContain("12:00 São Paulo time");
    expect(faq).toContain("do not count");
    expect(sponsors).toContain(longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, ""));
    expect(sponsors).toContain(longDate(SEASON_ONE.endsOn));
    expect(sponsors).toContain("12:00 São Paulo time");
  });

  it("does not show a partnerships address or a form that cannot send", () => {
    const previous = process.env.NEXT_PUBLIC_SPONSOR_FORM_ENABLED;
    process.env.NEXT_PUBLIC_SPONSOR_FORM_ENABLED = "on";
    const page = html(createElement(SponsorsPage));
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SPONSOR_FORM_ENABLED;
    else process.env.NEXT_PUBLIC_SPONSOR_FORM_ENABLED = previous;
    const visible = `${page}\n${sponsors}\n${faq}`;
    expect(page).toContain("The partnerships channel will be announced on this page.");
    expect(faq).toContain("The partnerships channel will be announced on this page.");
    expect(visible).not.toMatch(/partners@|sponsors@/i);
    expect(page).not.toContain("<form");
    expect(page).not.toContain(">Send<");
    expect(sponsors).not.toContain("<form");
    expect(sponsors).not.toContain(">Send<");
    expect(page).not.toContain("mailto:");
    expect(page).not.toContain("never an auction");
    expect(page).not.toMatch(/@gsr\.surf/i);
  });

  it("tells a surfer how entry, age, identity, verdicts, and receipts work", () => {
    expect(surfers).toContain("raw, unpublished");
    expect(surfers).toContain("best 10");
    expect(surfers).toContain(longDate(SEASON_ONE.ageAsOf));
    expect(surfers).toContain("Under 18");
    expect(surfers).not.toMatch(/Ages 13 to 17|Under 13/);
    expect(surfers).toContain("pseudonym");
    expect(surfers).toContain("no KYC");
    expect(surfers).toContain("Biggest Paddle-In Wave");
    expect(surfers).toContain("Paddle-in only");
    expect(surfers).toContain("18");
    expect(surfers).toContain('href="/rules"');
    expect(surfers).toContain("the Rules");
    expect(surfers).toContain("vision model");
    expect(surfers).not.toContain("may be asked to place waves");
    expect(surfers).not.toMatch(/enter \d+ of the \d+ modalities/);
    expect(surfers).toContain("Monday to Sunday, UTC");
    expect(surfers).toContain("Sunday 21:00 to Sunday 20:59, São Paulo time");
    expect(surfers).not.toMatch(/Preseason|1 December 2026/);
    expect(surfers).toContain("receipt");
    expect(surfers).toContain('href="/verify"');
    expect(faq).toContain("no KYC");
    expect(faq).toContain("best 10");
    expect(faq).toContain('href="/rules"');
    expect(faq).toContain("the Rules");
  });

  it("points judges at the Rules and does not name a panel model", () => {
    expect(judges).toContain("Judge applications will be announced on this page.");
    expect(judges).toContain("Judges compare the waves, blind.");
    expect(judges).not.toMatch(/seat|slice/i);
    expect(judges).toContain('href="/rules"');
    expect(judges).toContain("before opening");
    expect(judges).toContain("consistency");
    expect(judges).toContain("collusion");
    expect(judges).not.toMatch(/Bruno/);
    expect(judges).not.toMatch(/Chamber of Champions|Upper Chamber|Athletes' College|the published quorum|reconsideration/i);
    expect(judges).not.toMatch(/\b7\b/);
    expect(judges).not.toContain("streak");
    expect(judges).not.toContain("8 ballots");
    expect(faq).toContain("before the season opens");
    expect(faq).toContain("Monday host");
    expect(faq).toContain("information only, no offer or contact channel yet");
    expect(faq).not.toContain("expression of interest");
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
    expect(footer).toContain("GSR · Global Surf Rankings");
    expect(footer).toContain("gsr.surf");
    expect(footer).toContain("GSR is not affiliated with, endorsed by, or sponsored by any other surfing circuit, league, or brand.");
    expect(footer).toContain("12:00 São Paulo time");
    expect(footer).not.toContain("GlobalSurfRankings.com");
    expect(footer).not.toContain("{{OPERADOR}}");
    expect(staticSitemapPaths(["/board/best-tube"])).toContain("/board/best-tube");
  });

  it("puts the home definition first and the duel below it", () => {
    const home = html(createElement(HomeExplainer, { signedIn: false }));
    const page = readFileSync("app/page.tsx", "utf8");
    const header = readFileSync("components/Header.tsx", "utf8");
    const duel = readFileSync("components/DuelStage.tsx", "utf8");
    expect(home.indexOf("GSR is the weekly global surf ranking by video submission.")).toBeLessThan(home.indexOf("Three doors"));
    expect(page.indexOf("<HomeExplainer")).toBeLessThan(page.indexOf("<GuestEye"));
    expect(page).toContain("Meanwhile, compare two waves.");
    expect(page).toContain("Judges compare the waves.");
    expect(page).not.toContain("Which one places higher?");
    expect(header).toContain("sticky top-0 z-40");
    const guest = duel.slice(duel.indexOf("export function GuestEye"));
    expect(guest).toContain("relative flex min-h-[70vh]");
    expect(guest).not.toContain("fixed inset-0");
    expect(guest).not.toContain("fixed inset-x-0");
  });

  it("does not state a judging model on the public pages", () => {
    const rules = html(createElement(RulesPage));
    const terms = html(createElement(TermsPage));
    const privacy = html(createElement(PrivacyPage)).replace(copy("en").yourDataBody, "");
    const home = html(createElement(HomeExplainer, { signedIn: false }));
    for (const page of [sponsors, surfers, judges, faq, rules, terms, privacy, home, footer]) {
      expect(page).not.toMatch(JUDGING_MODEL);
      expect(page).not.toMatch(/<div hidden>[\s\S]*DRAFT|pending legal review/i);
      expect(page).not.toContain("{{OPERADOR}}");
    }
    expect(faq).not.toContain("What is the quorum?");
    expect(faq).not.toMatch(/seat|slice/i);
    expect(surfers).not.toContain("in the the Rules");
    expect(surfers).toContain("the Rules");
    expect(rules).toContain("Judges compare the waves.");
    expect(rules).toContain("12:00 São Paulo time");
    expect(rules).toContain("First scores 100, second 60, third 45, and sixth 22.");
    expect(sponsors).toContain("From age 18");
    expect(sponsors).not.toMatch(/age 13|From 13|Under-13/);
    expect(sponsors).toContain("Where the brand appears");
    expect(sponsors).not.toContain("The visibility");
    expect(sponsors).toContain("Sponsorship contracts will be signed only with a company yet to be incorporated.");
    expect(sponsors).not.toContain("Founding Season seal");
    expect(privacy).toContain("gsr-w-");
    expect(privacy).toContain("At most 40");
    expect(privacy).toContain("gsr-watch is cleared");
    expect(privacy).not.toContain("minor's video");
    expect(privacy).not.toContain("minor's account");
    expect(privacy).not.toContain(">Children<");
    expect(surfers).not.toContain("minor's video");
    expect(privacy).toContain("The wait is 10 seconds");
    expect(privacy).not.toContain("durationMs");
    expect(privacy).toContain("2 hours");
    expect(privacy).toContain("not stored in the database");
    expect(faq).toContain("Under 18 cannot create an account");
    expect(home).toContain("The minimum age on the platform is 18");
    expect(home).not.toContain("Founding Season seal");
    expect(rules).toContain("other modalities and other divisions");
    expect(rules).toContain("your crew");
    expect(terms).toContain("other modalities and other divisions");
    expect(terms).toContain("your crew");
    expect(judges).toContain("from your crew, or a declared clubmate");
    expect(privacy).toContain("every video in that set");
    expect(privacy).not.toContain("shorter clip");
    expect(judges).toContain("you judge only other modalities and other divisions");
    expect(sponsors).toContain("The seven modalities are");
    expect(sponsors).toContain("Wave Pool");
    expect(sponsors).toContain("modality");
    expect(terms).toContain(TERMS_VERSION);
    expect(TERMS_VERSION).toBe("2026-11-29");
    expect(privacy).not.toMatch(/\bDRAFT\b/);
    const notice = "Draft — under legal review; final version before launch";
    for (const page of [terms, privacy]) {
      expect(page.startsWith(`<div`)).toBe(true);
      expect(page.indexOf(notice)).toBeLessThan(page.indexOf("<h1"));
      expect(page.split(notice).length - 1).toBe(1);
      expect(page).not.toContain("<div hidden");
      expect(page).not.toMatch(/<!--[\s\S]*DRAFT/i);
    }
    expect(privacy).toContain("Version 2026-11-29");
    expect(privacy).not.toContain("2026-11-26");
    expect(privacy).toContain("{{CONTROLADOR_NOME}}");
    expect(privacy).toContain("acts as encarregado");
    expect(privacy).toContain("LGPD art. 33");
    expect(privacy).toContain("The lawful basis and safeguards will be named here before launch.");
    expect(privacy).not.toMatch(/standard contractual clauses/i);
    expect(judges).not.toMatch(/13 to 17/);
    expect(home).toContain("Best Tube");
    expect(home).not.toMatch(/ridden in that week|only age division/);
    const rendered = [sponsors, surfers, judges, faq, rules, terms, privacy, home, footer];
    for (const page of rendered) {
      expect(page).not.toMatch(/six modalities|six of the seven/i);
    }
    expect(privacy).toContain("Safeguards will be named before launch (see International transfer).");
    expect(privacy).not.toContain("under their own terms and safeguards");
    expect(readFileSync("content/pt/home_PT.md", "utf8")).not.toMatch(/seis modalidades/);
    expect(readFileSync("content/pt/juiz_PT.md", "utf8")).not.toMatch(/só se julga/);
    const removed = [sponsors, surfers, judges, faq, rules, terms, privacy, home, footer]
      .join("\n")
      .replaceAll("No presentation seat has been sold.", "");
    expect(removed).not.toMatch(/presentation seat|recortes|faturamento formal|showcase mode|presentation lock-up|ISO week|weekly root|Age division Open|goes higher|places higher|best wave of the year|current season/i);
    for (const file of ["app/athlete/[slug]/page.tsx", "app/videos/[id]/page.tsx", "app/videos/[id]/receipt/page.tsx", "app/videos/page.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("publishedWavePoints");
    }
    expect(home).toContain(WHAT_IS_GSR.title);
    expect(readFileSync("app/page.tsx", "utf8")).toContain("WHAT_IS_GSR");
    expect(readFileSync("app/regulamento/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/constitution/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/documentos/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/robots.ts", "utf8")).toContain('"/regulamento"');
    expect(readFileSync("app/escrow/page.tsx", "utf8")).toContain(
      "if (!payoutsEnabled()) return { robots: { index: false, follow: false } };",
    );
    const receipt = readFileSync("app/videos/[id]/receipt/page.tsx", "utf8");
    expect(receipt).not.toContain(">Quorum<");
    expect(receipt).not.toContain("toward the quorum");
    expect(receipt).not.toContain("the panel");
  });

  it("does not use the word prize on the public pages", () => {
    const files = [
      "app/page.tsx",
      "app/about/page.tsx",
      "app/rules/page.tsx",
      "app/sponsors/page.tsx",
      "app/surfers/page.tsx",
      "app/judges/page.tsx",
      "app/faq/page.tsx",
      "app/ranking/page.tsx",
      "app/calendar/page.tsx",
      "app/board/[slug]/page.tsx",
    ];
    for (const file of files) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(PRIZE_WORD);
    }
    for (const page of [sponsors, surfers, judges, faq]) {
      expect(page).not.toMatch(PRIZE_WORD);
    }
    const about = readFileSync("app/about/page.tsx", "utf8");
    const rules = readFileSync("app/rules/page.tsx", "utf8");
    expect(about).toContain("Season points and ranking status are what a surfer can see today.");
    expect(rules).toContain("The ranking is season points and ranking status.");
  });
});
