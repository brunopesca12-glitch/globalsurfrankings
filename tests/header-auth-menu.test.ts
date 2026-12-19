import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  path: "/",
  session: null as { user: { id: string; role: "ATHLETE" | "ADMIN" } } | null,
  user: null as { role: "ATHLETE" | "ADMIN" } | null,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => state.path,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: { href: string; children: ReactNode; className?: string }) =>
    createElement("a", { href, className, ...props }, children),
}));

vi.mock("next-auth/react", () => ({
  signOut: () => undefined,
}));

vi.mock("next-auth", () => ({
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
    ballot: { count: async () => 0 },
    athlete: { findUnique: async () => ({ slug: "ada-lane" }) },
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ college: "RANKED", pending: 0 }),
}));

import { Header } from "@/components/Header";
import nextConfig from "../next.config";
import middleware from "../middleware";

function linkTags(html: string, href: string): string[] {
  return [...html.matchAll(new RegExp(`<a\\b[^>]*href="${href}"[^>]*>[\\s\\S]*?<\\/a>`, "g"))].map((match) => match[0]);
}

async function markup(): Promise<string> {
  return renderToStaticMarkup(await Header());
}

function call(pathname: string) {
  return middleware(new NextRequest(`https://gsr.surf${pathname}`), {} as never);
}

describe("signed-out header account menu", () => {
  beforeEach(() => {
    state.locale = "en";
    state.path = "/";
    state.session = null;
    state.user = null;
  });

  it("shows Sign in and Create account on desktop and mobile, and keeps Judge on mobile only", async () => {
    const html = await markup();
    const signIn = linkTags(html, "/sign-in");
    const create = linkTags(html, "/sign-up");
    expect(signIn.some((tag) => tag.includes("Sign in") && !tag.includes("md:hidden"))).toBe(true);
    expect(create.some((tag) => tag.includes("Create account") && !tag.includes("md:hidden"))).toBe(true);
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('href="/sign-up"');
    const judge = [...html.matchAll(/<a\b[^>]*href="\/judge"[^>]*>[\s\S]*?<\/a>/g)].map((match) => match[0]);
    expect(judge.some((tag) => tag.includes("Judge") && tag.includes("md:hidden"))).toBe(true);
    expect(html).not.toContain("Sign out");
    expect(html).not.toContain("My waves");
  });
});

describe("signed-in header account menu", () => {
  beforeEach(() => {
    state.locale = "en";
    state.path = "/";
    state.session = { user: { id: "user-1", role: "ATHLETE" } };
    state.user = { role: "ATHLETE" };
  });

  it("keeps My waves, Submit your wave, Profile, and Sign out", async () => {
    const html = await markup();
    expect(html).toContain("My waves");
    expect(html).toContain('data-testid="header-my-waves"');
    expect(html).toContain("Submit your wave");
    expect(html).toContain("Profile");
    expect(html).toContain("Sign out");
    expect(html).not.toContain("Create account");
    expect(html).not.toContain(">Sign in<");
  });

  it("shows admin links for an admin and still includes Sign out", async () => {
    state.session = { user: { id: "admin-1", role: "ADMIN" } };
    state.user = { role: "ADMIN" };
    const html = await markup();
    expect(html).toContain("Admin");
    expect(html).toContain("Review");
    expect(html).toContain("Sign out");
    expect(html).toContain("My waves");
    expect(html).toContain("Profile");
  });

  it("hides Judge on desktop and mobile for an admin, and keeps Admin and Review", async () => {
    state.session = { user: { id: "admin-1", role: "ADMIN" } };
    state.user = { role: "ADMIN" };
    const html = await markup();
    expect(html).not.toContain('data-testid="nav-judge"');
    expect(html).not.toContain('href="/judge"');
    expect(html).not.toContain(">Judge<");
    expect(html).not.toContain("Judge (");
    expect(html).toContain("Admin");
    expect(html).toContain("Review");
    expect(html).toContain('href="/admin/judge"');
    expect(html).toContain('href="/admin/review"');
    expect(html).toContain("grid-cols-3");
  });

  it("still shows Judge for a signed-in athlete on desktop and mobile", async () => {
    const html = await markup();
    expect(html).toContain('data-testid="nav-judge"');
    expect(html).toContain('href="/judge"');
    expect(html).toContain(">Judge<");
    expect(html).not.toContain("Admin");
    expect(html).not.toContain("Review");
    expect(html).toContain("grid-cols-4");
  });
});

describe("permanent auth URL redirects", () => {
  it("lists 308 aliases for signup, login, and signin, including /pt", async () => {
    const rules = await nextConfig.redirects!();
    const find = (source: string) => rules.find((rule) => rule.source === source);
    expect(find("/signup")).toMatchObject({ destination: "/sign-up", statusCode: 308 });
    expect(find("/login")).toMatchObject({ destination: "/sign-in", statusCode: 308 });
    expect(find("/signin")).toMatchObject({ destination: "/sign-in", statusCode: 308 });
    expect(find("/pt/signup")).toMatchObject({ destination: "/sign-up", statusCode: 308 });
    expect(find("/pt/login")).toMatchObject({ destination: "/sign-in", statusCode: 308 });
    expect(find("/pt/signin")).toMatchObject({ destination: "/sign-in", statusCode: 308 });
    const sources = rules.map((rule) => rule.source);
    expect(sources.indexOf("/pt/signup")).toBeLessThan(sources.indexOf("/pt/:path*"));
    expect(sources.indexOf("/pt/login")).toBeLessThan(sources.indexOf("/pt/:path*"));
    expect(sources.indexOf("/pt/signin")).toBeLessThan(sources.indexOf("/pt/:path*"));
  });

  it("308s the aliases in middleware so /pt paths never land on a missing page", async () => {
    const cases = [
      ["/signup", "https://gsr.surf/sign-up"],
      ["/login", "https://gsr.surf/sign-in"],
      ["/signin", "https://gsr.surf/sign-in"],
      ["/pt/signup", "https://gsr.surf/sign-up"],
      ["/pt/login", "https://gsr.surf/sign-in"],
      ["/pt/signin", "https://gsr.surf/sign-in"],
    ] as const;
    for (const [pathname, location] of cases) {
      const response = await call(pathname);
      expect(response?.status, pathname).toBe(308);
      expect(response?.headers.get("location"), pathname).toBe(location);
    }
  });
});
