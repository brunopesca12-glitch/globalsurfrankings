import { hashSync } from "bcryptjs";
import { describe, expect, it, vi } from "vitest";

const password = "password12";
const user = {
  bannedAt: null as Date | null,
  suspendedAt: new Date("2027-02-01"),
  passwordHash: hashSync(password, 4),
  accountStatus: "ACTIVE" as const,
};

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => user },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "surfer", role: "ATHLETE" } }),
  signIn: async () => "/account",
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => null }),
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
}));

import { login } from "@/app/actions/auth";
import EnterPage from "@/app/enter/page";
import JudgePage from "@/app/judge/page";

async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message.slice("REDIRECT ".length);
    throw error;
  }
  throw new Error("expected redirect");
}

describe("a suspended account", () => {
  it("signs in only to /account and cannot open enter or judge", async () => {
    const form = new FormData();
    form.set("email", "ada@example.com");
    form.set("password", password);
    expect(await redirectOf(() => login({ error: null }, form))).toBe("/account");

    expect(await redirectOf(() => EnterPage())).toBe("/account");
    expect(await redirectOf(() => JudgePage())).toBe("/account");
  });
});
