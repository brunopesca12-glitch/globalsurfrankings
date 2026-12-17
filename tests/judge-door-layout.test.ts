import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  path: "/judge",
  locale: "en" as "en" | "pt",
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => {
      if (name === "x-gsr-pathname" || name === "next-url") return state.path;
      if (name === "x-gsr-locale") return state.locale;
      return null;
    },
  }),
  cookies: async () => ({ get: () => undefined }),
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => state.session,
  signIn: async () => undefined,
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
  default: () => ({ auth: async () => null }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

import JudgeLayout from "@/app/judge/layout";
import JudgeHomePage from "@/app/judge/page";
import { isJudgeDoorRequest } from "@/lib/locale-path";

async function door(path: string, locale: "en" | "pt"): Promise<string> {
  state.session = null;
  state.path = path;
  state.locale = locale;
  const page = await JudgeHomePage({});
  return renderToStaticMarkup(await JudgeLayout({ children: page }));
}

describe("logged-out judge door", () => {
  beforeEach(() => {
    state.session = null;
    state.path = "/judge";
    state.locale = "en";
  });

  it("treats only the judge index as the public door", () => {
    expect(isJudgeDoorRequest("/judge")).toBe(true);
    expect(isJudgeDoorRequest("/pt/judge")).toBe(true);
    expect(isJudgeDoorRequest("/judge?intent=submit")).toBe(true);
    expect(isJudgeDoorRequest("/pt/judge?intent=submit")).toBe(true);
    expect(isJudgeDoorRequest("/judge/confirm")).toBe(false);
    expect(isJudgeDoorRequest("/pt/judge/history")).toBe(false);
    expect(isJudgeDoorRequest("/judge/ballot")).toBe(false);
    expect(isJudgeDoorRequest("")).toBe(false);
  });

  it("renders JudgeDoor on /judge without sending the visitor to sign-in", async () => {
    const html = await door("/judge", "en");
    expect(html).toContain('data-testid="judge-door"');
    expect(html).toContain("Enter your email to continue");
    expect(html).toContain("Continue");
    expect(html).not.toContain("/sign-in");
  });

  it("renders JudgeDoor on /pt/judge without sending the visitor to sign-in", async () => {
    const html = await door("/pt/judge", "pt");
    expect(html).toContain('data-testid="judge-door"');
    expect(html).toContain("Informe seu e-mail para continuar");
    expect(html).toContain("Continuar");
    expect(html).not.toContain("/sign-in");
    expect(html).not.toContain("/pt/sign-in");
  });

  it("still sends a logged-out visitor on a judge subroute to sign-in", async () => {
    state.path = "/judge/confirm";
    await expect(JudgeLayout({ children: createElement("p", null, "secret") })).rejects.toThrow("REDIRECT:/sign-in");
    state.path = "/pt/judge/history";
    state.locale = "pt";
    await expect(JudgeLayout({ children: createElement("p", null, "secret") })).rejects.toThrow("REDIRECT:/pt/sign-in");
  });
});
