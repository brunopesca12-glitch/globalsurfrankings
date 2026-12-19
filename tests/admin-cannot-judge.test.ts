import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  path: "/",
  session: null as { user: { id: string; role: "ATHLETE" | "ADMIN" } } | null,
  user: null as {
    id: string;
    role: "ATHLETE" | "ADMIN";
    bannedAt: Date | null;
    bannedUntil: Date | null;
    suspendedAt: Date | null;
    collegeOverride: null;
    seats: { college: string }[];
    athlete: { id: string } | null;
  } | null,
  open: 0,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => state.path,
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: { href: string; children: ReactNode; className?: string }) =>
    createElement("a", { href, className, ...props }, children),
}));

vi.mock("next-auth/react", () => ({
  signOut: () => undefined,
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
  default: () => ({
    auth: () => new Response(null, { status: 200 }),
  }),
}));

vi.mock("@/lib/locale", () => ({
  getLocale: async () => state.locale,
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => state.session,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => state.user },
    ballot: { count: async () => state.open },
    athlete: { findUnique: async () => ({ slug: "ada-lane" }) },
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ college: "RANKED", pending: 0 }),
  readPostAuthJudgeState: async () => ({ hasEligibleWave: false, onboarded: true }),
}));

vi.mock("@/lib/judge-context", () => ({
  loadJudgeContext: async () => ({
    chamberAthleteIds: new Set<string>(),
    enteredAthleteIds: new Set<string>(),
  }),
}));

import { Header } from "@/components/Header";
import JudgeHomePage from "@/app/judge/page";

function judgeLinks(html: string): string[] {
  return [...html.matchAll(/<a\b[^>]*href="\/judge"[^>]*>[\s\S]*?<\/a>/g)].map((match) => match[0]);
}

async function headerMarkup(): Promise<string> {
  return renderToStaticMarkup(await Header());
}

async function judgeMarkup(): Promise<string> {
  return renderToStaticMarkup(await JudgeHomePage({}));
}

describe("admin accounts cannot judge", () => {
  beforeEach(() => {
    state.locale = "en";
    state.path = "/";
    state.session = { user: { id: "admin-1", role: "ADMIN" } };
    state.user = {
      id: "admin-1",
      role: "ADMIN",
      bannedAt: null,
      bannedUntil: null,
      suspendedAt: null,
      collegeOverride: null,
      seats: [],
      athlete: null,
    };
    state.open = 4;
  });

  it("hides the Judge button and Judge (N) badge for ADMIN on desktop and mobile", async () => {
    const html = await headerMarkup();
    expect(html).not.toContain('data-testid="nav-judge"');
    expect(judgeLinks(html)).toEqual([]);
    expect(html).not.toContain("Judge (4)");
    expect(html).not.toContain(">Judge<");
    expect(html).toContain("Admin");
    expect(html).toContain("Review");
    expect(html).toContain('href="/admin/judge"');
    expect(html).toContain('href="/admin/review"');
  });

  it("still shows Judge for a signed-in athlete, including the open-ballot badge", async () => {
    state.session = { user: { id: "user-1", role: "ATHLETE" } };
    state.user = {
      id: "user-1",
      role: "ATHLETE",
      bannedAt: null,
      bannedUntil: null,
      suspendedAt: null,
      collegeOverride: null,
      seats: [],
      athlete: { id: "athlete-1" },
    };
    const html = await headerMarkup();
    expect(html).toContain('data-testid="nav-judge"');
    expect(html).toContain("Judge (4)");
    expect(judgeLinks(html).some((tag) => tag.includes("Judge (4)"))).toBe(true);
    expect(html).not.toContain(">Admin<");
    expect(html).not.toContain(">Review<");
  });

  it("keeps signed-out Judge, Sign in, and Create account", async () => {
    state.session = null;
    state.user = null;
    state.open = 0;
    const html = await headerMarkup();
    expect(html).toContain('data-testid="nav-judge"');
    expect(html).toContain("Sign in");
    expect(html).toContain("Create account");
    expect(judgeLinks(html).some((tag) => tag.includes("Judge") && tag.includes("md:hidden"))).toBe(true);
  });

  it("tells an ADMIN on /judge that admin accounts cannot judge waves", async () => {
    const html = await judgeMarkup();
    expect(html).toContain("Admin accounts cannot judge waves.");
    expect(html).toContain(
      "Operator accounts manage the platform and Monday&#x27;s verdict, so they do not place waves. Sign in with an athlete account to judge.",
    );
    expect(html).toContain("Go to Admin");
    expect(html).toContain('href="/admin/judge"');
    expect(html).toContain("Rankings");
    expect(html).toContain('href="/"');
    expect(html).not.toContain("YOU'RE NOT JUDGING YET");
    expect(html).not.toContain("You're not judging yet.");
    expect(html).not.toContain("This account runs Monday. It does not place waves.");
    expect(html.toLowerCase()).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/);
  });
});
