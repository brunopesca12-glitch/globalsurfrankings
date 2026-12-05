import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bag = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  session: { user: { id: "u1", role: "ATHLETE" as const } } as { user: { id: string; role: "ATHLETE" } } | null,
  account: { bannedAt: null as Date | null, suspendedAt: null as Date | null } as {
    bannedAt: Date | null;
    suspendedAt: Date | null;
  } | null,
  queueCalls: 0,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => children ?? href,
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => bag.session,
}));

vi.mock("@/lib/locale", () => ({
  getLocale: async () => bag.locale,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => bag.account },
    entry: { findMany: async () => [] },
    ballot: { findFirst: async () => null },
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => {
    bag.queueCalls += 1;
    return { college: "RANKED", onboarded: true, pending: 0, dutyRemaining: 0, dutyWaived: false, sealed: 0, open: 0 };
  },
  loadJudgeStack: async () => ({ items: [] }),
  loadRankSession: async () => null,
  canReverseSeal: () => false,
}));

vi.mock("@/components/PlaceBoard", () => ({ PlaceBoard: () => null }));
vi.mock("@/components/FlagWave", () => ({ FlagWave: () => null }));
vi.mock("@/app/actions/ballot", () => ({ undoPlacement: async () => undefined }));

import BallotPage from "@/app/judge/ballot/page";

async function redirectedTo(): Promise<string> {
  try {
    await BallotPage({ searchParams: Promise.resolve({}) });
    throw new Error("expected redirect");
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return error.message.slice("REDIRECT:".length);
    }
    throw error;
  }
}

describe("ballot sends a closed or suspended account to /judge", () => {
  beforeEach(() => {
    bag.locale = "en";
    bag.session = { user: { id: "u1", role: "ATHLETE" } };
    bag.account = { bannedAt: null, suspendedAt: null };
    bag.queueCalls = 0;
  });

  it("redirects a suspended account to /judge and does not draw the queue", async () => {
    bag.account = { bannedAt: null, suspendedAt: new Date("2026-12-04T12:00:00.000Z") };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("redirects a closed account to /judge and does not draw the queue", async () => {
    bag.account = { bannedAt: new Date("2026-12-04T12:00:00.000Z"), suspendedAt: null };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("keeps the /pt locale", async () => {
    bag.locale = "pt";
    bag.account = { bannedAt: null, suspendedAt: new Date("2026-12-04T12:00:00.000Z") };
    await expect(redirectedTo()).resolves.toBe("/pt/judge");
    expect(bag.queueCalls).toBe(0);
  });
});
