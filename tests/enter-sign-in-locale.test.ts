import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { keepPtPath } from "@/lib/locale-path";

const bag = vi.hoisted(() => ({
  headerLocale: "en" as string | null,
  cookie: undefined as string | undefined,
  accept: null as string | null,
  session: null as { user: { id: string } } | null,
  account: null as { accountStatus: string; signedUpMinor: boolean; publicOptIn: boolean } | null,
  athlete: null as { id: string } | null,
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/link", () => ({
  default: () => null,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "gsr-locale" && bag.cookie ? { value: bag.cookie } : undefined),
  }),
  headers: async () => ({
    get: (name: string) => {
      if (name === "x-gsr-locale") return bag.headerLocale;
      if (name === "accept-language") return bag.accept;
      return null;
    },
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: async () => bag.session }));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => bag.account },
    athlete: { findUnique: async () => bag.athlete },
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ pending: 0 }),
}));

import EnterPage from "@/app/enter/page";

async function landed(): Promise<string> {
  try {
    await EnterPage({});
    return "";
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) return error.message.slice("REDIRECT:".length);
    throw error;
  }
}

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (path.endsWith(".ts") || path.endsWith(".tsx")) out.push(path);
  }
  return out;
}

describe("bare /enter sign-in", () => {
  beforeEach(() => {
    bag.headerLocale = "en";
    bag.cookie = undefined;
    bag.accept = null;
    bag.session = null;
    bag.account = null;
    bag.athlete = null;
  });

  it("stays on English sign-in when no locale is known", async () => {
    expect(await landed()).toBe("/sign-in");
  });

  it("follows the pt cookie even though /enter is the English path", async () => {
    bag.cookie = "pt";
    expect(await landed()).toBe("/pt/sign-in");
  });

  it("follows Accept-Language when the cookie is absent", async () => {
    bag.accept = "pt-BR,pt;q=0.9,en;q=0.8";
    expect(await landed()).toBe("/pt/sign-in");
    bag.accept = "en-US,en;q=0.9,pt;q=0.8";
    expect(await landed()).toBe("/sign-in");
  });

  it("keeps an explicit English cookie ahead of Accept-Language", async () => {
    bag.cookie = "en";
    bag.accept = "pt-BR";
    expect(await landed()).toBe("/sign-in");
  });

  it("sends a stale session the same way as an unsigned visit", async () => {
    bag.session = { user: { id: "gone" } };
    bag.cookie = "pt";
    expect(await landed()).toBe("/pt/sign-in");
    bag.cookie = undefined;
    bag.accept = "pt";
    expect(await landed()).toBe("/pt/sign-in");
    bag.accept = null;
    expect(await landed()).toBe("/sign-in");
  });

  it("sends a surfer with no profile to /pt/profile only from the Portuguese page", async () => {
    bag.session = { user: { id: "minor" } };
    bag.account = { accountStatus: "ACTIVE", signedUpMinor: true, publicOptIn: false };
    expect(await landed()).toBe("/profile");
    bag.headerLocale = "pt";
    expect(await landed()).toBe("/pt/profile");
  });
});

describe("locale redirect audit", () => {
  it("leaves no hardcoded redirect in app/ or lib/ that drops /pt", () => {
    const drops: string[] = [];
    const call = /(?<![\w.])redirect\(\s*(["'`])(\/[^"'`]*)\1/g;
    for (const file of [...sourceFiles("app"), ...sourceFiles("lib")]) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(call)) {
        const path = match[2] ?? "";
        if (keepPtPath(path, "pt") !== path) drops.push(`${file} ${path}`);
      }
    }
    expect(drops).toEqual([]);
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    expect(enter).toContain("return redirectToSignIn(locale)");
    expect(enter).toContain('redirect(keepPtPath("/profile", locale))');
    expect(readFileSync("lib/auth.config.ts", "utf8")).toContain('acceptLanguage: request.headers.get("accept-language")');
  });
});
