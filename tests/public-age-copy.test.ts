import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import AboutPage from "@/app/about/page";
import FaqPage, { metadata as faqMeta } from "@/app/faq/page";
import { metadata as homeMeta } from "@/app/page";
import JudgesPage, { metadata as judgesMeta } from "@/app/judges/page";
import PrivacyPage, { metadata as privacyMeta } from "@/app/privacy/page";
import RulesPage, { metadata as rulesMeta } from "@/app/rules/page";
import SignInPage from "@/app/sign-in/page";
import SignUpPage from "@/app/sign-up/page";
import SponsorsPage, { metadata as sponsorsMeta } from "@/app/sponsors/page";
import SurfersPage, { metadata as surfersMeta } from "@/app/surfers/page";
import TermsPage, { metadata as termsMeta } from "@/app/terms/page";
import VerifyPage from "@/app/verify/page";
import { metadata as ptAboutMeta } from "@/app/pt/about/page";
import { metadata as ptFaqMeta } from "@/app/pt/faq/page";
import { metadata as ptHomeMeta } from "@/app/pt/page";
import { metadata as ptJudgesMeta } from "@/app/pt/judges/page";
import { metadata as ptPrivacyMeta } from "@/app/pt/privacy/page";
import { metadata as ptRulesMeta } from "@/app/pt/rules/page";
import { metadata as ptSignInMeta } from "@/app/pt/sign-in/page";
import { generateMetadata as ptSignUpMeta } from "@/app/pt/sign-up/page";
import { metadata as ptSponsorsMeta } from "@/app/pt/sponsors/page";
import { metadata as ptSurfersMeta } from "@/app/pt/surfers/page";
import { metadata as ptTermsMeta } from "@/app/pt/terms/page";
import { Footer } from "@/components/Footer";
import { HomeExplainer } from "@/components/HomeExplainer";
import { PtAbout, PtFaq, PtHome, PtJudges, PtPrivacy, PtRules, PtSponsors, PtSurfers, PtTerms } from "@/components/pt/Pages";
import type { Metadata } from "next";

vi.mock("@/lib/auth", () => ({
  auth: async () => null,
  signIn: async () => undefined,
  signOut: async () => undefined,
  handlers: {},
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("@/app/actions/auth", () => ({
  login: async () => ({ error: null }),
  register: async () => ({ error: null }),
}));

vi.mock("@/app/actions/password", () => ({
  requestPasswordReset: async () => ({ error: null }),
  resetPassword: async () => ({ error: null }),
}));

vi.mock("@/app/actions/entry", () => ({
  submitEntry: async () => ({ error: null }),
}));

vi.mock("@/app/actions/profile", () => ({
  completeAthleteProfile: async () => ({ error: null, saved: false }),
  updateProfile: async () => ({ error: null, saved: false }),
}));

vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("REDIRECT");
  },
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const localeHolder: { value: string | null } = { value: null };

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "x-gsr-locale" ? localeHolder.value : null),
  }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }),
}));

const previous = process.env.GSR_MIN_AGE;

afterEach(() => {
  localeHolder.value = null;
  if (previous === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = previous;
});

function visible(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function metaText(meta: Metadata): string {
  const graph = meta.openGraph;
  const description = typeof graph === "object" && graph && "description" in graph ? String(graph.description ?? "") : "";
  const title = typeof graph === "object" && graph && "title" in graph ? String(graph.title ?? "") : "";
  return [meta.title, meta.description, title, description].map((part) => (part == null ? "" : String(part))).join("\n");
}

/** Sentences that stay on a public page at the 18 floor, and why the word is not the 13–17 account. */
const KEPT = [
  /Menores de 18 não abrem conta/,
  /Menores de 18 não criam conta/,
  /Menor de 18 anos não é nomeado como juiz/,
  /Você é responsável por manter a senha em sigilo/,
  /não torna a GSR responsável por como/,
  /de alguém de quem você é responsável, cônjuge, parceiro ou parente próximo/,
  /from someone for whom you are a guardian, spouse, partner, or close relative/,
  /the parent of two hashes is SHA-256/,
];

const PATTERNS = [
  /\b13\b/g,
  /13\s*[–-]\s*17/g,
  /13\s+to\s+17/gi,
  /13\s+a\s+1[57]/gi,
  /a partir de 13/gi,
  /\bI am 13\b/gi,
  /Ages 13/gi,
  /De 13 a 17/g,
  /under 13/gi,
  /menos de 13/gi,
  /Menores de 13/g,
  /\bminors?\b/gi,
  /\bmenores?\b/gi,
  /\bguardians?\b/gi,
  /\bresponsável\b/gi,
  /\bcrianças?\b/gi,
  /\bchild(?:ren)?\b/gi,
  /\bparents?\b/gi,
  /\bpais\b/gi,
  /pai, mãe/gi,
];

function leaks(text: string): string[] {
  const found: string[] = [];
  for (const pattern of PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const at = match.index ?? 0;
      const window = text.slice(Math.max(0, at - 90), Math.min(text.length, at + match[0].length + 90));
      if (KEPT.some((ok) => ok.test(window))) continue;
      found.push(window);
    }
  }
  return found;
}

async function markup(node: ReactNode | Promise<ReactNode>): Promise<string> {
  return visible(renderToStaticMarkup(await node));
}

async function publicText(): Promise<string> {
  localeHolder.value = null;
  const en = await Promise.all([
    markup(createElement(HomeExplainer, { signedIn: false })),
    markup(createElement(FaqPage)),
    markup(createElement(JudgesPage)),
    markup(createElement(PrivacyPage)),
    markup(createElement(RulesPage)),
    markup(createElement(SponsorsPage)),
    markup(createElement(SurfersPage)),
    markup(createElement(TermsPage)),
    markup(AboutPage()),
    markup(createElement(VerifyPage)),
    markup(SignUpPage()),
    markup(SignInPage({ searchParams: Promise.resolve({}) })),
    markup(Footer()),
  ]);
  localeHolder.value = "pt";
  const pt = await Promise.all([
    markup(createElement(PtHome, { signedIn: false })),
    markup(createElement(PtFaq)),
    markup(createElement(PtJudges)),
    markup(createElement(PtPrivacy)),
    markup(createElement(PtRules)),
    markup(createElement(PtSponsors)),
    markup(createElement(PtSurfers)),
    markup(createElement(PtTerms)),
    markup(createElement(PtAbout)),
    markup(SignUpPage()),
    markup(SignInPage({ searchParams: Promise.resolve({}) })),
    markup(Footer()),
  ]);
  const layoutCopy = readFileSync("app/layout.tsx", "utf8");
  const layoutDescriptions = [...layoutCopy.matchAll(/const (?:EN|PT)_DESCRIPTION = "([^"]+)"/g)].map((match) => match[1] ?? "");
  const metas = [
    homeMeta,
    faqMeta,
    judgesMeta,
    privacyMeta,
    rulesMeta,
    sponsorsMeta,
    surfersMeta,
    termsMeta,
    ptHomeMeta,
    ptFaqMeta,
    ptJudgesMeta,
    ptPrivacyMeta,
    ptRulesMeta,
    ptSponsorsMeta,
    ptSurfersMeta,
    ptTermsMeta,
    ptAboutMeta,
    ptSignInMeta,
    await ptSignUpMeta(),
  ].map(metaText);
  return [...en, ...pt, ...metas, ...layoutDescriptions].join("\n");
}

describe("public pages at the default age floor", () => {
  it("does not show the 13–17 account when GSR_MIN_AGE is unset", async () => {
    delete process.env.GSR_MIN_AGE;
    expect(leaks(await publicText())).toEqual([]);
  });

  it("does not show the 13–17 account when GSR_MIN_AGE is empty", async () => {
    process.env.GSR_MIN_AGE = "";
    expect(leaks(await publicText())).toEqual([]);
  });

  it("still renders the 13–17 terms when the floor is set to 13", async () => {
    process.env.GSR_MIN_AGE = "13";
    const terms = await markup(createElement(TermsPage));
    const privacy = await markup(createElement(PrivacyPage));
    const ptTerms = await markup(createElement(PtTerms));
    const ptPrivacy = await markup(createElement(PtPrivacy));
    expect(terms).toContain("If you are 13 to 15");
    expect(privacy).toContain("For ages 13 to 17");
    expect(privacy).toContain("Children");
    expect(ptTerms).toContain("Se você tem de 13 a 15");
    expect(ptPrivacy).toContain("Para idades de 13 a 17");
    expect(ptPrivacy).toContain("Crianças");
  });
});
