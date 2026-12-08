import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * GD-63: the wait between confirming a place and seeing the next wave.
 * A seal is followed by a full page load, so the action must not re-render the ballot page
 * into its own response (revalidatePath), and the saved screen must not re-run the weekly draw.
 */
const bag = vi.hoisted(() => ({
  revalidated: [] as string[],
  outcome: "sealed" as "sealed" | "rejected" | "closed" | "early",
  left: false,
  ensureCalls: 0,
  readCalls: 0,
}));

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => {
    bag.revalidated.push(path);
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }),
  headers: async () => ({ get: () => null }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => children ?? href,
}));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1", role: "ATHLETE" } }) }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/judge-watch", () => ({ clearLegacyWatch: () => undefined }));
vi.mock("@/lib/judge-media-guard", () => ({ judgeMediaRefusesBallot: async () => false }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ bannedAt: null, suspendedAt: null }) },
    entry: { findMany: async () => [{ isoYear: 2026, isoWeek: 50 }] },
    ballot: { findFirst: async () => null },
  },
}));

const queueView = { college: "RANKED", onboarded: true, pending: 0, dutyRemaining: 2, dutyWaived: false, sealed: 1, open: 5 };
vi.mock("@/lib/judge-queue", () => ({
  placeOnStackResult: async () => ({ outcome: bag.outcome }),
  waveLeftJudging: async () => bag.left,
  ensureWeeklyQueue: async () => {
    bag.ensureCalls += 1;
    return queueView;
  },
  readWeeklyQueue: async () => {
    bag.readCalls += 1;
    return queueView;
  },
  loadJudgeStack: async () => ({ event: "e", edition: "d", tiles: [] }),
  loadRankSession: async () => null,
  canReverseSeal: () => false,
  sealedAtPlace: async () => false,
}));
vi.mock("@/components/PlaceBoard", () => ({ PlaceBoard: () => null }));
vi.mock("@/components/FlagWave", () => ({ FlagWave: () => null }));
vi.mock("@/components/JudgeIntro", () => ({ JudgeIntro: () => null }));
vi.mock("@/app/actions/ballot", () => ({ undoPlacement: async () => undefined }));

beforeEach(() => {
  bag.revalidated = [];
  bag.outcome = "sealed";
  bag.left = false;
  bag.ensureCalls = 0;
  bag.readCalls = 0;
});

describe("seal action: no page re-render in its response", () => {
  it("a sealed place answers with the saved-screen href and revalidates nothing", async () => {
    vi.resetModules();
    vi.doUnmock("@/app/actions/ballot");
    const { placeWaveState } = await import("@/app/actions/ballot");
    const form = new FormData();
    form.set("ballotId", "b1");
    form.set("place", "2");
    const state = await placeWaveState({ status: "idle" } as never, form);
    expect(state).toEqual({ status: "sealed", href: "/judge/ballot?sealed=1&place=2" });
    expect(bag.revalidated).toEqual([]);
  });

  it("a wave that left judging answers 'left' and revalidates nothing", async () => {
    vi.resetModules();
    vi.doUnmock("@/app/actions/ballot");
    bag.outcome = "rejected";
    bag.left = true;
    const { placeWaveState } = await import("@/app/actions/ballot");
    const form = new FormData();
    form.set("ballotId", "b1");
    form.set("place", "1");
    const state = await placeWaveState({ status: "idle" } as never, form);
    expect(state).toEqual({ status: "error", code: "left" });
    expect(bag.revalidated).toEqual([]);
  });
});

describe("saved screen: reads the queue, does not run the draw", () => {
  it("?sealed=1 reads the queue once and never calls ensureWeeklyQueue", async () => {
    const { default: BallotPage } = await import("@/app/judge/ballot/page");
    const page = await BallotPage({ searchParams: Promise.resolve({ sealed: "1", place: "1" }) });
    expect(page).toBeTruthy();
    expect(bag.readCalls).toBe(1);
    expect(bag.ensureCalls).toBe(0);
  });

  it("the ballot itself (no ?sealed) still runs the draw", async () => {
    const { default: BallotPage } = await import("@/app/judge/ballot/page");
    try {
      await BallotPage({ searchParams: Promise.resolve({}) });
    } catch {
      // the stubbed queue has no ballot; only the call matters here
    }
    expect(bag.ensureCalls).toBe(1);
    expect(bag.readCalls).toBe(0);
  });
});
