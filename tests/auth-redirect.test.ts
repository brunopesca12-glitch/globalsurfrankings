import { beforeEach, describe, expect, it, vi } from "vitest";

const queue = vi.hoisted(() => ({
  open: 0,
  onboarded: false,
  landingCalls: 0,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));

vi.mock("@/lib/db", () => ({ prisma: {} }));

vi.mock("@/lib/judge-queue", () => ({
  readPostAuthJudgeState: async () => {
    queue.landingCalls += 1;
    return { hasEligibleWave: queue.open > 0, onboarded: queue.onboarded };
  },
}));

vi.mock("@/lib/locale", () => ({
  rememberAuthLocale: async () => "en",
}));

import { login, register, signedInDestination } from "@/app/actions/auth";

const NO_PASSWORD = "Sign in with Google, Apple, or a passkey. There is no platform password.";

describe("password sign-up and sign-in are closed", () => {
  beforeEach(() => {
    queue.open = 0;
    queue.onboarded = false;
    queue.landingCalls = 0;
  });

  it("refuses password sign-up and does not keep the password", async () => {
    const data = new FormData();
    data.set("email", "ada@example.com");
    data.set("password", "password1");
    const result = await register({ error: null }, data);
    expect(result.error).toBe(NO_PASSWORD);
    expect(JSON.stringify(result)).not.toContain("password1");
  });

  it("refuses password sign-in and writes no ballot", async () => {
    const data = new FormData();
    data.set("email", "ada@example.com");
    data.set("password", "password1");
    await expect(login({ error: null }, data)).resolves.toEqual({ error: NO_PASSWORD });
    expect(queue.landingCalls).toBe(0);
  });

  it("lands a plain sign-in with no callback on Home", async () => {
    await expect(signedInDestination({ id: "user-1", accountStatus: "ACTIVE" }, "")).resolves.toBe("/");
  });

  it("sends a first-visit judge who signed in from /judge to practice", async () => {
    queue.onboarded = false;
    await expect(signedInDestination({ id: "user-1", accountStatus: "ACTIVE" }, "/judge")).resolves.toBe("/practice");
  });

  it("does not send an ADMIN account to practice after a /judge callback", async () => {
    queue.onboarded = false;
    await expect(
      signedInDestination({ id: "admin-1", accountStatus: "ACTIVE", role: "ADMIN" }, "/judge"),
    ).resolves.toBe("/judge");
  });

  it("keeps a callback that is not the empty judge screen", async () => {
    await expect(signedInDestination({ id: "user-1", accountStatus: "ACTIVE" }, "/ranking")).resolves.toBe("/ranking");
  });
});
