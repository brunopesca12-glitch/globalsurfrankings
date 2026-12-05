import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bag = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  session: { user: { id: "u1", role: "ATHLETE" as const } } as { user: { id: string; role: "ATHLETE" } } | null,
  account: { bannedAt: null as Date | null, bannedUntil: null as Date | null, suspendedAt: null as Date | null } as {
    bannedAt: Date | null;
    bannedUntil?: Date | null;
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

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysAhead = (n: number) => new Date(Date.now() + n * DAY);

describe("ballot sends a banned or suspended account to /judge", () => {
  beforeEach(() => {
    bag.locale = "en";
    bag.session = { user: { id: "u1", role: "ATHLETE" } };
    bag.account = { bannedAt: null, bannedUntil: null, suspendedAt: null };
    bag.queueCalls = 0;
  });

  it("redirects a suspended account to /judge and does not draw the queue", async () => {
    bag.account = { bannedAt: null, bannedUntil: null, suspendedAt: new Date("2026-12-04T12:00:00.000Z") };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("redirects a banned account (legacy row, no bannedUntil, banned a day ago) to /judge and does not draw the queue", async () => {
    bag.account = { bannedAt: daysAgo(1), bannedUntil: null, suspendedAt: null };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("redirects an active ban (now < bannedUntil) to /judge and does not draw the queue", async () => {
    bag.account = { bannedAt: daysAgo(10), bannedUntil: daysAhead(355), suspendedAt: null };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("treats an expired ban (now > bannedUntil) as not banned: no redirect, the queue is drawn", async () => {
    bag.account = { bannedAt: daysAgo(400), bannedUntil: daysAgo(35), suspendedAt: null };
    await BallotPage({ searchParams: Promise.resolve({}) });
    expect(bag.queueCalls).toBe(1);
  });

  it("treats a legacy ban older than one year (bannedUntil null) as expired", async () => {
    bag.account = { bannedAt: daysAgo(400), bannedUntil: null, suspendedAt: null };
    await BallotPage({ searchParams: Promise.resolve({}) });
    expect(bag.queueCalls).toBe(1);
  });

  it("still holds a suspension even when an old ban has expired", async () => {
    bag.account = { bannedAt: daysAgo(400), bannedUntil: daysAgo(35), suspendedAt: daysAgo(1) };
    await expect(redirectedTo()).resolves.toBe("/judge");
    expect(bag.queueCalls).toBe(0);
  });

  it("keeps the /pt locale", async () => {
    bag.locale = "pt";
    bag.account = { bannedAt: null, bannedUntil: null, suspendedAt: new Date("2026-12-04T12:00:00.000Z") };
    await expect(redirectedTo()).resolves.toBe("/pt/judge");
    expect(bag.queueCalls).toBe(0);
  });
});
