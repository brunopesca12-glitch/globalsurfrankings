import { hashSync } from "bcryptjs";
import { describe, expect, it, vi } from "vitest";

const password = "password12";
const user = {
  bannedAt: new Date("2027-03-01") as Date | null,
  suspendedAt: null as Date | null,
  passwordHash: hashSync(password, 4),
  accountStatus: "ACTIVE" as const,
};

const locale = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => user },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => null,
  signIn: async () => "/account",
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => (name === "x-gsr-locale" ? locale.value : null) }),
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
}));

import { login } from "@/app/actions/auth";

async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message.slice("REDIRECT ".length);
    throw error;
  }
  throw new Error("expected redirect");
}

describe("a banned account", () => {
  it("signs in to the account page, and to the Portuguese account page from a PT request", async () => {
    const form = new FormData();
    form.set("email", "ada@example.com");
    form.set("password", password);
    locale.value = null;
    expect(await redirectOf(() => login({ error: null }, form))).toBe("/account");
    locale.value = "pt";
    expect(await redirectOf(() => login({ error: null }, form))).toBe("/pt/account");
  });
});
