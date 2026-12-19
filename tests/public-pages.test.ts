import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AUDIENCE_LINKS, FOOTER_LINKS, HEADER_LINKS, controllerLabel, staticSitemapPaths } from "@/lib/public-site";
import { longDate, SEASON_ONE } from "@/lib/seasons";
import FaqPage from "@/app/faq/page";
import { JudgesGuide as JudgesPage } from "@/components/JudgesGuide";
import { SurfersGuide as SurfersPage } from "@/components/SurfersGuide";
import PrivacyPage from "@/app/privacy/page";
import RulesPage from "@/app/rules/page";
import { SponsorsView as SponsorsPage } from "@/components/SponsorsView";
import TermsPage from "@/app/terms/page";
import { Footer } from "@/components/Footer";
import { HomeBoard } from "@/components/HomeBoard";
import { HomeExplainer } from "@/components/HomeExplainer";
import { PtPrivacy } from "@/components/pt/Pages";
import { GUARDIAN_VIDEO_LICENSE_VERSION } from "@/lib/guardian";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { seasonStatus } from "@/lib/season-status";
import { TERMS_VERSION } from "@/lib/legal";
import { weekCloseSentence } from "@/lib/week-close-copy";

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
const IDENTITY_WHEN_PAID =
  "No identity check to enter. If a prize is paid, identity is verified only then, under Art. 31.";

function withoutPaidIdentity(page: string): string {
  return page.replaceAll(IDENTITY_WHEN_PAID, "");
}
const JUDGING_MODEL = /\b(chamber|quorum|colleges|median|desk|panel)\b|champions panel|the ranked/i;

function expectPublic(page: string) {
  expect(page.toLowerCase()).not.toContain("discipline");
  expect(page).not.toMatch(COMPANY);
  expect(page).not.toMatch(/US\$|\$\d/);
  expect(page).not.toMatch(ABSENT);
  expect(withoutPaidIdentity(page)).not.toMatch(PRIZE_WORD);
  expect(page).not.toContain("{{OPERADOR}}");
  expect(page).not.toMatch(/\bLTDA\b|\bInc\./);
  expect(page).toContain('href="/terms"');
  expect(page).toContain('href="/privacy"');
  expect(page).toContain("modality");
}

describe("public audience pages", () => {
  const sponsors = html(createElement(SponsorsPage));
  // GD-86 item 4: the Surfers and Judges texts moved into /rules; the old routes redirect there.
  const surfers = html(createElement(SurfersPage));
  const judges = html(createElement(JudgesPage));
  const faq = html(createElement(FaqPage));
  let footer = "";
  beforeAll(async () => {
    footer = html(await Footer());
  });

  it("renders sponsors, surfers, judges, and the FAQ", () => {
    expect(sponsors).toContain("Sponsors");
    // GD-86 item 4: the page titles "Surfers" and "Judges" are now the Rules section headings.
    const rulesHtml = html(createElement(RulesPage));
    expect(rulesHtml).toContain("Surfers");
    expect(rulesHtml).toContain("Judges");
    expect(rulesHtml).not.toContain('data-testid="draft-tag"');
    expect(surfers).toContain("How to enter");
    expect(judges).toContain("Judging at GSR");
    expect(faq).toContain("FAQ");
    // Bruno 09/12 10:13: the sponsors page names Instagram once, inside the highlighted delivery line only.
    const delivery = sponsors.match(/<mark data-testid="sponsors-instagram"[\s\S]*?<\/mark>/)?.[0] ?? "";
    expect(delivery).toContain("Your media delivery happens on Instagram, not here.");
    const sponsorsChecked = sponsors.replace(delivery, "").replace(/<figure data-testid="sponsors-video-slot"[\s\S]*?<\/figure>/, "");
    for (const page of [sponsorsChecked, surfers, judges, faq]) expectPublic(page);
  });

  it("states the season and Monday at 12:00 UTC", () => {
    expect(faq).not.toMatch(/Preseason|1 December 2026/);
    expect(faq).toContain("Season One runs from 1 January to 31 October 2027");
    expect(faq).toContain("12:00 UTC");
    expect(faq).toContain("do not count");
    expect(sponsors).toContain(longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, ""));
    expect(sponsors).toContain(longDate(SEASON_ONE.endsOn));
    expect(sponsors).toContain("12:00 UTC");
    expect(sponsors).toContain("Season One has no sponsor.");
    expect(sponsors).not.toContain("with no sponsor at launch");
    expect(sponsors).toContain("Global Surf Rankings presented by Founding Presenter");
    expect(sponsors).not.toContain("the Founding Presenter's name");
    expect(sponsors).not.toContain("[Founding Presenter]");
    expect(sponsors).toContain("enters for free");
    expect(sponsors).not.toContain("Entry is free.");
    expect(sponsors).toContain("Best Tube, Best Aerial, Biggest Paddle-In Wave, Best Small-Wave Performance, Frontside Lines, Backside Lines and Pool Ride");
    expect(readFileSync("app/sponsors/page.tsx", "utf8")).toContain(
      'description: "What the Founding Presenter is and how to talk to GSR. Season One has no sponsor."',
    );
  });

  it("shows the partnerships address as a mailto and no form", () => {
    expect(sponsors).toContain("Partnerships:");
    expect(sponsors).toContain('href="mailto:partnerships@gsr.surf"');
    expect(sponsors.replace(/<[^>]+>/g, "")).toContain(
      "To express interest, write to partnerships@gsr.surf. This is not an offer and creates no commitment on either side.",
    );
    expect(faq).toContain("Partnerships: partnerships@gsr.surf");
    expect(faq).not.toContain("The partnerships channel will be announced on this page.");
    expect(faq).not.toContain("mailto:");
    expect(sponsors).not.toContain("<form");
    expect(sponsors).not.toContain("never an auction");
  });

  it("tells a surfer how entry, age, identity, verdicts, and receipts work", () => {
    expect(surfers).toContain("One raw wave.");
    expect(surfers).not.toContain("unpublished");
    expect(surfers).toContain("best 10");
    // Art. 5 (legal file line 47): the athlete's age on the date of the wave governs; six divisions, men's and women's.
    expect(surfers).toContain("Division age is your age on the date of the wave.");
    expect(surfers).toContain("Open, Masters 40+, 50+, 60+, sub-18 and sub-15");
    expect(surfers).not.toContain("Under 40 on that day is Open");
    expect(surfers).toContain("Ages 13 to 17");
    expect(surfers).toContain("Under 13");
    expect(surfers).toContain("pseudonym");
    expect(surfers).toContain(IDENTITY_WHEN_PAID);
    expect(surfers).toContain("Biggest Paddle-In Wave");
    expect(surfers).toContain("Paddle-in only");
    expect(surfers).toContain("18");
    expect(surfers).toContain("Every uploaded wave goes through an automated technical check of frames from the file");
    expect(surfers.split("Every uploaded wave goes through an automated technical check of frames from the file").length - 1).toBe(1);
    const minorJudges =
      "Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.";
    const flat = (markup: string) => markup.replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    expect(flat(surfers)).toContain(minorJudges);
    expect(flat(faq)).toContain(minorJudges);
    expect(surfers).not.toContain("vision model");
    expect(surfers).not.toContain("How a result stands");
    expect(surfers).not.toContain("may be asked to place waves");
    expect(surfers).not.toMatch(/enter \d+ of the \d+ modalities/);
    expect(surfers).toContain("Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC");
    expect(surfers).not.toContain("Sunday 21:00 to Sunday 20:59");
    expect(surfers).toContain("Sunday 23:59 UTC");
    expect(faq).toContain("Biggest Paddle-In Wave is open from age 18");
    expect(faq).not.toContain("Onda Grande entries are 18+");
    expect(faq).toContain("You must be 13 or older on the day you submit the wave (18 or older for Biggest Paddle-In Wave).");
    expect(faq).not.toContain("Onda Grande");
    expect(surfers).not.toMatch(/Preseason|1 December 2026/);
    expect(surfers).toContain("receipt");
    expect(surfers).toContain('href="/verify"');
    expect(faq).toContain(IDENTITY_WHEN_PAID);
    expect(faq).toContain("best 10");
    expect(faq).toContain('href="/rules"');
    expect(faq).toContain("the Rules");
  });

  it("points judges at the Rules and does not name a panel model", () => {
    expect(judges).not.toContain("Judge applications will be announced on this page.");
    expect(judges).not.toContain("How to apply");
    expect(judges).toContain("How judging works");
    expect(judges.replace(/&#x27;/g, "'")).toContain("Each judge inserts one new wave into their own list, without the surfer's name.");
    expect(judges).not.toContain("Judges compare the waves in the same modality");
    expect(judges).not.toContain("Judges compare the waves. Do not");
    expect(judges).not.toContain("Judging is blind");
    expect(judges).not.toContain("Judge blind");
    expect(judges).not.toContain("wants to apply to judge");
    expect(judges).toContain("Judging is part of entering.");
    expect(judges).toContain(
      "Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves you can judge yet, your wave is released without waiting.",
    );
    expect(faq).toContain(
      "Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves to judge right now, your wave is released.",
    );
    expect(surfers).toContain(
      "Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves to judge right now, your wave is released.",
    );
    expect(judges).toContain("A placement can be changed until Sunday 23:59 UTC. After that, it is final.");
    expect(judges).not.toContain("32 comparisons");
    expect(judges).not.toContain("44–49");
    expect(faq).toContain("finish those placements by Sunday 23:59 UTC. That is 3 judgments for 1 entry, banked across the season.");
    expect(faq).not.toContain("32 comparisons");
    expect(faq).not.toContain("Separately");
    expect(judges.replace(/&#x27;/g, "'")).toContain("Declare ties you know about. Write to privacy@gsr.surf with the subject 'Ties'. The system does not check family or sponsorship ties for you, so declare them before you judge. You judge what is presented. If you know the surfer or have a conflict of interest, use I know this surfer / conflict of interest to skip that wave.");
    expect(judges.replace(/&#x27;/g, "'")).toContain("The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject 'Ties'. Judging the wave of someone you have such a tie with, without declaring it, means a ban. You judge what is presented. If you know the surfer or have a conflict of interest, use I know this surfer / conflict of interest to skip that wave.");
    expect(judges.replace(/&#x27;/g, "'")).toContain("You insert each new wave into your own list, without the surfer's name, and every 3 judgments you seal earn 1 entry, banked across the season. Judging closes on Sunday at 23:59 UTC.");
    expect(judges).toContain("Boards drop every Monday at 12:00 UTC.");
    expect(judges.replace(/&#x27;/g, "'")).toContain("A judge is independent. A judge's score comes from how close their list is to Monday's result and from known-answer waves they insert — never from which way one placement went.");
    expect(judges).not.toContain("Reputation comes from the volume of judgements");
    expect(judges).not.toContain("The operator filters");
    expect(faq).toContain("The guardian can revoke the acceptance or delete the account from the link in the email.");
    expect(judges).not.toMatch(/seat|slice/i);
    // GD-86 item 4: the Judges text now sits inside /rules, so its "Also on GSR" links to /rules are gone.
    expect(judges).toContain("Independence and conflicts of interest");
    expect(judges).not.toContain("before opening");
    expect(judges).not.toContain("How many judges");
    expect(judges).not.toMatch(/Chamber of Champions|Upper Chamber|Athletes' College|the published quorum|reconsideration/i);
    expect(judges).not.toMatch(/\b7\b/);
    expect(judges).not.toContain("streak");
    expect(judges).not.toContain("8 ballots");
    expect(faq).toContain("it waits until the next Monday.");
    expect(faq).not.toContain("before the season opens");
    expect(faq).toContain("Monday host");
    expect(faq).not.toContain("Shorebreak");
    expect(faq).not.toContain("Golden Eye");
    expect(faq).not.toContain("on every one of these pages");
  });

  it("links the pages from the header, the footer, and the sitemap", () => {
    expect(HEADER_LINKS.map((item) => item.href)).toEqual(["/", "/league", "/judge"]);
    expect(HEADER_LINKS.map((item) => item.label)).toEqual(["Leaderboard", "The league", "Judge"]);
    const header = readFileSync("components/Header.tsx", "utf8");
    expect(header).toContain("t.submitWave");
    expect(header).toContain('href={keepPtPath("/enter", locale)}');
    expect(header).toContain("viewer.signedIn");
    expect(header).toContain("md:hidden");
    expect(header).toContain("min-h-11");
    expect(readFileSync("components/Footer.tsx", "utf8")).toContain("pb-24");
    expect(readFileSync("next.config.ts", "utf8")).toContain('"/pt/:path*"');
    expect(readFileSync("next.config.ts", "utf8")).not.toContain('"/judge"');
    expect(readFileSync("lib/auth.config.ts", "utf8")).toContain('headers.set("x-gsr-locale", "en")');
    expect(readFileSync("lib/locale-path.ts", "utf8")).toContain('"/lineup"');
    // GD-86 items 2-4 (Bruno 13/12 11:00): Surfers and Judges left the footer; their texts are sections of /rules.
    for (const link of AUDIENCE_LINKS.filter((item) => item.href !== "/surfers" && item.href !== "/judges")) {
      expect(HEADER_LINKS.map((item) => item.href)).not.toContain(link.href);
      expect(footer).toContain(`href="${link.href}"`);
      expect(FOOTER_LINKS.map((item) => item.href)).toContain(link.href);
      expect(staticSitemapPaths([])).toContain(link.href);
    }
    for (const href of ["/how-it-works", "/rules", "/constitution", "/audit", "/about"]) {
      expect(footer).toContain(`href="${href}"`);
    }
    expect(staticSitemapPaths([])).toContain("/waves");
    expect(staticSitemapPaths([])).toContain("/calendar");
    expect(footer).toContain("GSR · Global Surf Rankings");
    expect(footer).toContain("gsr.surf");
    expect(footer).toContain("GSR is not affiliated with, endorsed by, or sponsored by any other surfing circuit, league, or brand.");
    expect(footer).toContain("12:00 UTC");
    expect(footer).not.toContain("GlobalSurfRankings.com");
    expect(footer).not.toContain("{{OPERADOR}}");
    expect(staticSitemapPaths(["/board/best-tube"])).toContain("/board/best-tube");
  });

  it("keeps the enter page fields and adds the judging card", () => {
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    const form = readFileSync("components/Forms.tsx", "utf8");
    const waves = readFileSync("components/owner/WavesPanel.tsx", "utf8");
    expect(enter).toContain("<details");
    expect(enter).toContain("t.enterLead");
    expect(enter).not.toContain("t.recordHint");
    expect(enter).not.toContain("uploadLimitLabel");
    expect(form).toContain("{t.recordHint} {uploadLimitLabel(uploadLimit)}");
    expect(enter).toContain("Current week: submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week.");
    expect(enter).toContain("t.oneWaveWeek");
    const enClose = "Submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week.";
    expect(weekCloseSentence("en")).toBe(enClose);
    expect(weekCloseSentence("en")).not.toMatch(/\d{4}-W\d{2}/);
    const detailsAt = enter.indexOf("<details");
    expect(enter.indexOf("weekCloseSentence(locale)")).toBeGreaterThan(-1);
    expect(enter.indexOf("weekCloseSentence(locale)")).toBeLessThan(detailsAt);
    expect(enter.slice(detailsAt)).toContain("Friday at 23:59 UTC");
    expect(enter.slice(detailsAt)).toContain("{weekCode}");
    expect(enter).toContain('data-iso-week={fact.icon === "week" ? weekCode : undefined}');
    expect(enter).toContain("dateTime={closeAt}");
    expect(enter).toContain("dateTime={weekCode}");
    expect(enter).not.toContain("t.thisWeek");
    expect(enter).not.toContain("`${t.thisWeek} ${weekCode}`");
    expect(enter).toContain('href="/judge/ballot"');
    expect(enter).toContain("afterStepOne");
    expect(form).toContain("min-h-12 w-full");
    expect(form).toContain(">1</p>");
    expect(form).toContain(">2</p>");
    expect(form).toContain(">3</p>");
    expect(form).toContain('name="theme"');
    expect(form).toContain('name="video"');
    expect(waves).toContain('queue.open > 0');
    expect(waves).toContain('href="/judge/ballot"');
    expect(waves).toContain('keepPtPath("/enter", locale)');
  });

  it("puts the home definition first and the list demo below it", () => {
    const home = html(createElement(HomeExplainer, { signedIn: false }));
    const page = readFileSync("app/page.tsx", "utf8");
    const header = readFileSync("components/Header.tsx", "utf8");
    expect(home.indexOf("GSR is the weekly global surf ranking by video submission.")).toBeLessThan(home.indexOf("Three doors"));
    expect(page).toContain("<DesktopLeaderboard");
    expect(page).toContain("pb-[calc(2.75rem+env(safe-area-inset-bottom))]");
    expect(readFileSync("components/HomeBoard.tsx", "utf8")).not.toContain("t.closedTest");
    expect(readFileSync("app/layout.tsx", "utf8")).not.toContain("2.75rem");
    const ptPage = readFileSync("app/pt/page.tsx", "utf8");
    expect(ptPage).toContain("<DesktopLeaderboard");
    expect(ptPage).toContain("pb-[calc(2.75rem+env(safe-area-inset-bottom))]");
    expect(page).toContain("WHAT_IS_GSR");
    expect(page).not.toContain("Three doors");
    expect(page).not.toContain("Meanwhile, compare two waves.");
    expect(page).not.toContain("DuelStage");
    expect(ptPage).not.toContain("DuelStage");
    expect(page).not.toContain("Which one places higher?");
    expect(header).toContain("sticky top-0 z-40");
    const demo = readFileSync("components/InsertDemo.tsx", "utf8");
    expect(demo).toContain("/demo-waves/ocean.mp4");
    expect(demo).toContain("insertionConfirmReady");
    expect(demo).not.toContain("fixed inset-0");
  });

  it("keeps an empty home to one card and makes Judge secondary", () => {
    const en = html(createElement(HomeBoard, { locale: "en", signedIn: false, editions: new Map() }));
    const pt = html(createElement(HomeBoard, { locale: "pt", signedIn: false, editions: new Map() }));
    const ptDate = seasonStatus(new Date(), "pt").date;
    for (const page of [en, pt]) {
      expect(page).toContain('role="tab"');
      expect(page).not.toContain("#2");
    }
    expect(en).toContain("Surfer");
    expect(pt).toContain("Surfista");
    expect(pt).not.toContain(">Surfer<");
    expect(en).toContain("Wave by wave, </span><span class=\"block\">week by week. </span><span class=\"block\">The world of surfing, </span><span class=\"block\">ranking itself.");
    expect(en).not.toContain("GSR is the weekly world surfing ranking by video submission.");
    expect(en).toContain("Season One opens on January 1, 2027.");
    expect(en).toContain("Be the first.");
    expect(en).toContain("Submit 1 wave");
    expect(en).toContain("Every 3 judgments earn 1 entry");
    expect(en).toContain("Enter the ranking");
    expect(en).toContain('href="/sign-up"');
    expect(en).toContain("Create account — free");
    const signUpAt = en.indexOf('href="/sign-up"');
    expect(en.slice(en.lastIndexOf("<a", signUpAt), signUpAt)).toContain("bg-[#c8ff3d]");
    expect(en.slice(en.lastIndexOf("<a", signUpAt), signUpAt)).toContain("text-[#0b0d0e]");
    const judgeAt = en.indexOf(">Judge<");
    expect(en.slice(en.lastIndexOf("<a", judgeAt), judgeAt)).not.toContain("bg-[#c8ff3d]");

    expect(pt).toContain("A GSR é o ranking mundial semanal do surfe por envio de vídeo.");
    expect(pt).toContain(`A Season One abre em ${ptDate}.`);
    expect(pt).toContain("Seja o primeiro.");
    expect(pt).toContain("Envie 1 onda");
    expect(pt).toContain("Cada 3 julgamentos valem 1 envio");
    expect(pt).toContain("Entre no ranking");
    expect(pt).toContain('href="/pt/sign-up"');
    expect(pt).toContain("Criar conta — grátis");

    const signed = html(createElement(HomeBoard, { locale: "en", signedIn: true, editions: new Map() }));
    expect(signed).toContain('href="/enter"');
    expect(signed).toContain("Submit your wave");
    expect(signed).not.toContain("Create account — free");
    const signedPt = html(createElement(HomeBoard, { locale: "pt", signedIn: true, editions: new Map() }));
    expect(signedPt).toContain('href="/pt/enter"');
    expect(signedPt).toContain("Enviar sua onda");
    expect(signedPt).not.toContain("Criar conta — grátis");
  });

  it("does not state a judging model on the public pages", () => {
    const rules = html(createElement(RulesPage));
    // The official Constitution is appended below the summary and uses words the summary avoids.
    const rulesSummary = rules.replace(/<section\b[^>]*data-testid="official-constitution"[^>]*>[\s\S]*?<\/section>/, "");
    const terms = html(createElement(TermsPage));
    expect(terms.replace(/&#x27;/g, "'").replace(/\s+/g, " ")).toContain(
      "Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.",
    );
    expect(terms.replace(/&#x27;/g, "'").replace(/\s+/g, " ")).toContain(
      "Every 3 judgments earn 1 entry, banked across the season: each wave you submit spends 1 credit and is held back from the weekly verdict while you have none. If there are no other waves to judge right now, your wave is released. To count toward Monday's verdict, finish those placements by Sunday 23:59 UTC.",
    );
    const privacy = html(createElement(PrivacyPage));
    const home = html(createElement(HomeExplainer, { signedIn: false }));
    expect(privacy).toContain("Biggest Paddle-In Wave is open from age 18");
    expect(privacy).not.toContain("Onda Grande entries are 18+");
    expect(home).toContain("Friday at 23:59 UTC");
    expect(rules).toContain("Friday at 23:59 UTC");
    expect(rules.replace(/\s+/g, " ")).toContain("Champions are crowned after 31 October 2027.");
    expect(rules).not.toContain("the season ends 31 October 2027");
    // Bruno/Kai 09/12 10:20: the explanatory page moved from /about to /how-it-works.
    expect(readFileSync("app/how-it-works/page.tsx", "utf8")).toContain("{SEASON_ONE.galaLabel}");
    expect(readFileSync("app/how-it-works/page.tsx", "utf8")).not.toContain("crowned");
    expect(readFileSync("app/calendar/page.tsx", "utf8")).not.toContain("crowned");
    expect(judges).toContain("Sunday 23:59 UTC");
    expect(judges).toContain("Boards drop every Monday at 12:00 UTC.");
    expect(judges).not.toContain("Brasília");
    expect(judges).not.toContain("São Paulo time");
    for (const page of [sponsors, surfers, judges, faq, rulesSummary, terms, privacy, home, footer]) {
      expect(page).not.toMatch(JUDGING_MODEL);
      expect(page).not.toMatch(/<div hidden>[\s\S]*DRAFT|pending legal review/i);
      expect(page).not.toContain("{{OPERADOR}}");
    }
    expect(faq).not.toContain("What is the quorum?");
    expect(faq.replace("three seats", "")).not.toMatch(/seat|slice/i);
    expect(surfers).not.toContain("in the the Rules");
    expect(surfers).not.toContain("How a result stands will be set out");
    expect(rules).toContain("Judges place each wave in a list.");
    expect(rules).toContain("Each judge inserts one new wave into their own list.");
    expect(rules).toContain("Pool Ride");
    expect(rules).toContain("leads to a one-year ban");
    expect(rulesSummary).not.toMatch(/Wave Pool|permanent ban|preseason|pré-temporada|pre-season/i);
    expect(terms).toContain("Pool Ride is a modality");
    expect(terms).toContain("leads to a one-year ban");
    expect(terms).toContain("A one-year ban is a later recorded decision");
    expect(terms).not.toMatch(/permanent ban|Wave Pool/i);
    expect(rules.replace(/&#x27;/g, "'")).toContain("The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject 'Ties'. You judge what is presented. If you know the surfer or have a conflict of interest, use I know this surfer / conflict of interest to skip that wave. The screen does not show the surfer.");
    expect(terms.replace(/&#x27;/g, "'").replace(/\s+/g, " ")).toContain("You insert each new wave into your own list. The system never shows you a wave of your own, or a wave from the exact modality-and-division combination you have entered this season — you may judge every other combination. It does not check family or sponsorship ties. Declare a child or ward, a spouse or close relative, or a sponsorship, employment or representation tie to privacy@gsr.surf with the subject 'Ties'. You judge what is presented. If you know the surfer or have a conflict of interest, use I know this surfer / conflict of interest to skip that wave. The screen does not show the surfer.");
    expect(rules).not.toContain("The operator filters");
    expect(terms).not.toContain("The operator filters");
    expect(rules).toContain("A placement can be changed until Sunday 23:59 UTC. After that, it is final.");
    expect(terms).toContain("A placement can be changed until Sunday 23:59 UTC. After that, it is final.");
    expect(terms.replace(/&#x27;/g, "'")).not.toContain("The eye score is the judge's score, not a score given to a wave.");
    expect(rules).toContain("12:00 UTC");
    expect(terms).toContain(TERMS_VERSION);
    expect(TERMS_VERSION).toBe("2026-12-05");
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
    expect(privacy).toContain(controllerLabel("en"));
    expect(privacy).not.toContain("{{CONTROLADOR_NOME}}");
    expect(privacy).toContain("acts as encarregado");
    expect(privacy).toContain("LGPD art. 33");
    expect(privacy).toContain("The lawful basis and safeguards will be named here before launch.");
    expect(privacy).not.toMatch(/standard contractual clauses/i);
    expect(judges).not.toMatch(/13 to 17/);
    expect(home).toContain("Best Tube");
    expect(home).not.toMatch(/ridden in that week|only age division/);
    const rendered = [sponsors, surfers, judges, faq, rulesSummary, terms, privacy, home, footer];
    for (const page of rendered) {
      expect(page).not.toMatch(/six modalities|six of the seven/i);
    }
    expect(privacy).toContain("Safeguards will be named before launch (see International transfer).");
    expect(privacy).not.toContain("under their own terms and safeguards");
    expect(readFileSync("content/pt/home_PT.md", "utf8")).not.toMatch(/seis modalidades/);
    expect(readFileSync("content/pt/juiz_PT.md", "utf8")).not.toMatch(/só se julga/);
    const removed = [sponsors, surfers, judges, faq, rulesSummary, terms, privacy, home, footer].join("\n");
    // Art. 8 names the current season in the declaration, so that phrase stays on the public pages.
    expect(removed).not.toMatch(/presentation seat|recortes|faturamento formal|showcase mode|presentation lock-up|ISO week|weekly root|Age division Open|goes higher|places higher|best wave of the year/i);
    for (const file of ["app/waves/[id]/page.tsx", "app/waves/[id]/receipt/page.tsx", "app/waves/page.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("publishedWavePoints");
    }
    expect(readFileSync("app/athlete/[slug]/page.tsx", "utf8")).toContain("getAthleteCard");
    expect(home).toContain(WHAT_IS_GSR.title);
    expect(readFileSync("app/page.tsx", "utf8")).toContain("WHAT_IS_GSR");
    expect(readFileSync("app/regulamento/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/constitution/page.tsx", "utf8")).not.toContain("notFound()");
    expect(readFileSync("app/constitution/page.tsx", "utf8")).toContain("robots: { index: false, follow: false }");
    expect(readFileSync("app/constitution/page.tsx", "utf8")).not.toContain("LEGAL_SLOTS");
    expect(readFileSync("app/documentos/page.tsx", "utf8")).toContain("DocumentsIndex");
    expect(readFileSync("app/documentos/page.tsx", "utf8")).not.toContain("notFound()");
    expect(readFileSync("app/robots.ts", "utf8")).toContain('"/regulamento"');
    expect(readFileSync("app/escrow/page.tsx", "utf8")).toContain(
      "if (!payoutsEnabled()) return { robots: { index: false, follow: false } };",
    );
    const receipt = readFileSync("app/waves/[id]/receipt/page.tsx", "utf8");
    expect(receipt).not.toContain(">Quorum<");
    expect(receipt).not.toContain("toward the quorum");
    expect(receipt).not.toContain("the panel");
  });

  it("prints the guardian video-license version from the constant and keeps the policy date", () => {
    const en = html(createElement(PrivacyPage));
    const pt = html(createElement(PtPrivacy));
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).toBe("2026-12-04");
    expect(en).toContain(`the video-license version ${GUARDIAN_VIDEO_LICENSE_VERSION}`);
    expect(pt).toContain(`a versão ${GUARDIAN_VIDEO_LICENSE_VERSION} dessa licença`);
    expect(en).not.toContain("video-license version 2026-11-29");
    expect(pt).not.toContain("versão 2026-11-29 dessa licença");
    expect(en).toContain("Version 2026-11-29. This policy describes gsr.surf and globalsurfrankings.com.");
    expect(pt).toContain("Versão 2026-11-29. Esta política descreve gsr.surf e globalsurfrankings.com.");
    const enSrc = readFileSync("app/privacy/page.tsx", "utf8");
    const ptSrc = readFileSync("components/pt/Pages.tsx", "utf8");
    expect(enSrc).toContain("the video-license version {GUARDIAN_VIDEO_LICENSE_VERSION}");
    expect(ptSrc).toContain("a versão {GUARDIAN_VIDEO_LICENSE_VERSION} dessa licença");
    expect(enSrc).toContain("Version 2026-11-29. This policy describes gsr.surf and globalsurfrankings.com.");
    expect(ptSrc).toContain("Versão 2026-11-29. Esta política descreve gsr.surf e globalsurfrankings.com.");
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
      expect(withoutPaidIdentity(readFileSync(file, "utf8")), file).not.toMatch(PRIZE_WORD);
    }
    for (const page of [sponsors, surfers, judges, faq]) {
      expect(withoutPaidIdentity(page)).not.toMatch(PRIZE_WORD);
    }
    const about = readFileSync("app/how-it-works/page.tsx", "utf8");
    const rules = readFileSync("app/rules/page.tsx", "utf8");
    expect(about).toContain("Season points open on ${longDate(SEASON_ONE.startsOn)}");
    expect(about).not.toContain("what a surfer can see today");
    expect(rules).toContain("The ranking is season points and ranking status.");
  });
});
