import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/i18n";
import { rejectDeletedUserToken } from "@/lib/session-user";

const gate = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  session: null as { user: { id: string; role: "ATHLETE" | "ADMIN" } } | null,
  account: null as {
    accountStatus: "ACTIVE" | "PENDING_GUARDIAN";
    birthDate: Date | null;
    role: "ATHLETE" | "ADMIN";
    signedUpMinor: boolean;
    publicOptIn: boolean;
  } | null,
  athlete: null as { id: string } | null,
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => children ?? href,
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => gate.session,
}));

vi.mock("@/lib/locale", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/locale")>();
  return {
    ...actual,
    getLocale: async () => gate.locale,
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => gate.account },
    athlete: { findUnique: async () => gate.athlete },
  },
}));

vi.mock("@/lib/data", () => ({
  getAthleteByUser: async () => gate.athlete,
  getSeasonRankings: async () => [],
  pointsForAthlete: () => 0,
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ dutyRemaining: 0, dutyWaived: false, open: 0 }),
}));

import EnterPage from "@/app/enter/page";
import MyWavesPage from "@/app/my-waves/page";
import ProfilePage from "@/app/profile/page";

const signedIn = { user: { id: "minor", role: "ATHLETE" as const } };

async function outcome(run: () => Promise<ReactNode>) {
  try {
    const node = await run();
    return { url: "", html: renderToStaticMarkup(node) };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return { url: error.message.slice("REDIRECT:".length), html: "" };
    }
    throw error;
  }
}

describe("deleted account session", () => {
  beforeEach(() => {
    gate.locale = "en";
    gate.session = signedIn;
    gate.account = null;
    gate.athlete = null;
  });

  it("drops a later JWT when the user row is gone and keeps a live sign-in", async () => {
    const token = { sub: "minor", role: "ATHLETE" as const };
    expect(await rejectDeletedUserToken(null, undefined, async () => false)).toBeNull();
    expect(await rejectDeletedUserToken(token, "signIn", async () => false)).toEqual(token);
    expect(await rejectDeletedUserToken(token, undefined, async () => true)).toEqual(token);
    expect(await rejectDeletedUserToken(token, undefined, async () => false)).toBeNull();
    expect(await rejectDeletedUserToken(token, "update", async () => false)).toBeNull();
    expect(
      await rejectDeletedUserToken(token, undefined, async () => {
        throw new Error("database down");
      }),
    ).toEqual(token);

    const authSource = readFileSync("lib/auth.ts", "utf8");
    expect(authSource).toMatch(/return rejectDeletedUserToken\(/);
    expect(authSource).toContain("prisma.user.findUnique");
    for (const file of ["app/profile/page.tsx", "app/enter/page.tsx", "app/my-waves/page.tsx"]) {
      expect(readFileSync(file, "utf8")).toContain("if (!account) return redirectToSignIn(locale);");
    }
  });

  it("sends profile, enter, and my waves to sign-in and never shows the operator account", async () => {
    const operator = copy("en").houseBody;
    const profile = await outcome(() => ProfilePage());
    const enter = await outcome(() => EnterPage({}));
    const waves = await outcome(() => MyWavesPage({}));
    expect(profile).toEqual({ url: "/sign-in", html: "" });
    expect(enter).toEqual({ url: "/sign-in", html: "" });
    expect(waves).toEqual({ url: "/sign-in", html: "" });
    expect(profile.html).not.toContain(operator);
    expect(enter.url).not.toBe("/profile");
    expect(waves.url).not.toBe("/profile");

    gate.locale = "pt";
    expect(await outcome(() => ProfilePage())).toEqual({ url: "/pt/sign-in", html: "" });
    expect((await outcome(() => EnterPage({}))).url).toBe("/pt/sign-in");
    expect((await outcome(() => MyWavesPage({}))).url).toBe("/pt/sign-in");
  });

  it("still shows the operator account when that user row exists", async () => {
    gate.session = { user: { id: "desk", role: "ADMIN" } };
    gate.account = {
      accountStatus: "ACTIVE",
      birthDate: null,
      role: "ADMIN",
      signedUpMinor: false,
      publicOptIn: false,
    };
    const profile = await outcome(() => ProfilePage());
    expect(profile.url).toBe("");
    expect(profile.html).toContain(copy("en").houseBody);
    expect(profile.html).toContain(copy("en").houseTitle);
  });

  it("still sends a live account with no athlete on to the profile", async () => {
    gate.account = {
      accountStatus: "ACTIVE",
      birthDate: new Date("2012-06-01"),
      role: "ATHLETE",
      signedUpMinor: true,
      publicOptIn: false,
    };
    expect((await outcome(() => EnterPage({}))).url).toBe("/profile");
    expect((await outcome(() => MyWavesPage({}))).url).toBe("/profile");
  });
});
