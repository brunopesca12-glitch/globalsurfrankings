import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  open: 0,
  countWhere: null as unknown,
  queueCalls: 0,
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

vi.mock("@/lib/locale", () => ({
  getLocale: async () => state.locale,
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => state.session,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => state.user },
    ballot: {
      count: async (args: unknown) => {
        state.countWhere = args;
        return state.open;
      },
    },
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => {
    state.queueCalls += 1;
    return { college: "RANKED", pending: 0 };
  },
}));

import { Header } from "@/components/Header";

function count(html: string, href: string): number {
  return html.split(`href="${href}"`).length - 1;
}

async function markup(): Promise<string> {
  return renderToStaticMarkup(await Header());
}

describe("submit-your-wave header link", () => {
  beforeEach(() => {
    state.locale = "en";
    state.path = "/";
    state.session = null;
    state.user = null;
    state.open = 0;
    state.countWhere = null;
    state.queueCalls = 0;
  });

  it("shows an outlined Submit your wave for a signed-out visitor, and keeps /enter off the bar", async () => {
    const html = await markup();
    expect(html).toContain("Submit your wave");
    expect(html).toContain('data-testid="nav-submit"');
    expect(html).toContain("border border-[#0b0d0e]");
    expect(html).toContain('href="/judge?intent=submit"');
    expect(count(html, "/enter")).toBe(0);
    expect(count(html, "/pt/enter")).toBe(0);
    expect(html).toContain("Leaderboard");
    expect(html).not.toContain(">Waves<");
    expect(html).toContain("grid-cols-4");
    expect(html).not.toContain("grid-cols-5");
  });

  it("shows the Portuguese outlined submit and Judge for a signed-out visitor", async () => {
    state.locale = "pt";
    state.path = "/pt";
    const html = await markup();
    expect(html).toContain("Enviar sua onda");
    expect(html).not.toContain("Submit your wave");
    expect(html).toContain("A liga");
    expect(html).toContain(">Julgar<");
    expect(html).toContain('href="/judge"');
    expect(html).toContain('href="/judge?intent=submit"');
    expect(html).not.toContain(">Envios<");
    expect(html).toContain("Criar conta");
    expect(html).toContain('href="/sign-up"');
    expect(html).toContain("Entrar");
    expect(html).toContain('href="/sign-in"');
    expect(count(html, "/pt/enter")).toBe(0);
    expect(html).toContain("grid-cols-4");
  });

  it("shows Submit your wave in the header and keeps My waves off the bottom bar when signed in", async () => {
    state.session = { user: { id: "user-1", role: "ATHLETE" } };
    state.user = { role: "ATHLETE" };
    const html = await markup();
    expect(count(html, "/enter")).toBe(2);
    expect(count(html, "/pt/enter")).toBe(0);
    const links = [...html.matchAll(/<a\b[^>]*href="\/enter"[^>]*>[^<]*<\/a>/g)].map((match) => match[0]);
    expect(links).toHaveLength(2);
    expect(links.every((tag) => tag.includes("Submit your wave"))).toBe(true);
    expect(links.some((tag) => tag.includes("border border-[#0b0d0e]"))).toBe(true);
    expect(html).toContain("bg-[#c8ff3d]");
    expect(html).toContain("My waves");
    expect(html).toContain("Account");
    expect(html).toContain("grid-cols-4");
    expect(html).not.toContain("grid-cols-5");
    expect(html).toContain("md:flex");
    expect(html).toContain("md:hidden");
  });

  it("points a signed-in Portuguese surfer at /pt/enter from a /pt page and from /judge", async () => {
    state.locale = "pt";
    state.session = { user: { id: "user-1", role: "ATHLETE" } };
    state.user = { role: "ATHLETE" };

    state.path = "/pt";
    const onPt = await markup();
    expect(count(onPt, "/pt/enter")).toBe(2);
    expect(onPt).toContain("Enviar sua onda");
    expect(onPt).toContain("Minhas ondas");
    expect(onPt).not.toContain("Submit your wave");
    expect(onPt).toContain("grid-cols-4");

    state.path = "/judge";
    const onJudge = await markup();
    expect(count(onJudge, "/pt/enter")).toBe(2);
    expect(onJudge).toContain("Enviar sua onda");
    expect(count(onJudge, "/enter")).toBe(0);
  });
});

describe("judge counter in the header", () => {
  beforeEach(() => {
    state.locale = "en";
    state.path = "/";
    state.session = { user: { id: "u1", role: "ATHLETE" } };
    state.user = { role: "ATHLETE" };
    state.open = 0;
    state.countWhere = null;
    state.queueCalls = 0;
  });

  it("shows the open-ballot count from one count query and never draws the queue", async () => {
    state.open = 3;
    const html = await markup();
    expect(html).toContain("Judge (3)");
    expect(state.queueCalls).toBe(0);
    expect(state.countWhere).toMatchObject({ where: { userId: "u1", status: "OPEN" } });
  });

  it("shows no number when nothing is open", async () => {
    const html = await markup();
    expect(html).not.toContain("Judge (");
    expect(state.queueCalls).toBe(0);
  });
});
