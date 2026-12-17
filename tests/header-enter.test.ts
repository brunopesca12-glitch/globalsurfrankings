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
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement("a", { href, className }, children),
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

  it("stays off the header and the bottom bar for a signed-out visitor", async () => {
    const html = await markup();
    expect(html).not.toContain("Submit your wave");
    expect(html).not.toContain("Enviar sua onda");
    expect(count(html, "/enter")).toBe(0);
    expect(count(html, "/pt/enter")).toBe(0);
    expect(html).toContain("Rankings");
    expect(html).not.toContain(">Waves<");
    expect(html).toContain("grid-cols-4");
    expect(html).not.toContain("grid-cols-5");
  });

  it("stays off the Portuguese header for a signed-out visitor", async () => {
    state.locale = "pt";
    state.path = "/pt";
    const html = await markup();
    expect(html).not.toContain("Enviar sua onda");
    expect(html).not.toContain("Submit your wave");
    expect(html).toContain("A liga");
    expect(html).not.toContain(">Envios<");
    expect(html).not.toContain("Criar conta");
    expect(html).not.toContain(">Julgar<");
    expect(count(html, "/pt/enter")).toBe(0);
    expect(html).toContain("grid-cols-4");
  });

  it("shows Submit your wave in the header and keeps My waves off the bottom bar when signed in", async () => {
    state.session = { user: { id: "user-1", role: "ATHLETE" } };
    state.user = { role: "ATHLETE" };
    const html = await markup();
    expect(count(html, "/enter")).toBe(2);
    expect(count(html, "/pt/enter")).toBe(0);
    const links = [...html.matchAll(/<a href="\/enter" class="([^"]*)">([^<]*)<\/a>/g)];
    expect(links).toHaveLength(2);
    expect(links.every((match) => match[2]?.startsWith("Submit your wave"))).toBe(true);
    expect(links.some((match) => match[1]?.includes("bg-[#c8ff3d]") && match[1]?.includes("min-h-11"))).toBe(true);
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
