import { hashSync } from "bcryptjs";
import { describe, expect, it, vi } from "vitest";

const password = "password12";
const user = {
  bannedAt: null as Date | null,
  suspendedAt: new Date("2027-02-01") as Date | null,
  passwordHash: hashSync(password, 4),
  accountStatus: "ACTIVE" as const,
  role: "ATHLETE" as const,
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
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    getAll: () => {
      throw new Error("cookies read");
    },
  }),
}));

import { login } from "@/app/actions/auth";
import { castComparison, placeWave, saveRanking, sealPlacement, undoPlacement } from "@/app/actions/ballot";
import { voteCalibration, voteLive, voteSeat } from "@/app/actions/feed";
import EnterPage from "@/app/enter/page";
import EyePage from "@/app/eye/page";
import JudgePage from "@/app/judge/page";
import BallotPage from "@/app/judge/ballot/page";
import { loadHeaderViewer } from "@/lib/header-viewer";
import { ensureWeeklyQueue, undoStackPlacement } from "@/lib/judge-queue";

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
    const viewer = await loadHeaderViewer();
    expect(viewer.signedIn).toBe(true);
    if (viewer.signedIn) expect(viewer.judge).toBeNull();

    const live = await voteLive("ballot", "left");
    const seat = await voteSeat("ballot");
    const calibration = await voteCalibration("duel", "LEFT");
    expect(live.ok).toBe(false);
    expect(seat.ok).toBe(false);
    expect(calibration.ok).toBe(false);
    expect((await ensureWeeklyQueue("surfer")).pending).toBe(0);

    const place = new FormData();
    place.set("ballotId", "ballot");
    place.set("place", "1");
    expect(await redirectOf(() => placeWave(place))).toBe("/account");
    const ranking = new FormData();
    ranking.set("ballotId", "ballot");
    ranking.set("order", "1");
    expect(await redirectOf(() => saveRanking(ranking))).toBe("/account");
    const undo = new FormData();
    undo.set("ballotId", "ballot");
    expect(await redirectOf(() => undoPlacement(undo))).toBe("/account");
    expect(await undoStackPlacement("surfer", "ballot")).toBe("rejected");
    const comparison = new FormData();
    comparison.set("ballotId", "ballot");
    comparison.set("comparison", "better");
    expect(await redirectOf(() => castComparison(comparison))).toBe("/account");
    const seal = new FormData();
    seal.set("ballotId", "ballot");
    expect(await redirectOf(() => sealPlacement(seal))).toBe("/account");
    expect(await redirectOf(() => EyePage())).toBe("/account");
    expect(await redirectOf(() => BallotPage({ searchParams: Promise.resolve({}) }))).toBe("/account");

    user.suspendedAt = null;
    user.bannedAt = new Date();
    expect((await voteLive("ballot", "left")).ok).toBe(false);
    expect((await ensureWeeklyQueue("surfer")).pending).toBe(0);
    expect(await redirectOf(() => placeWave(place))).toBe("/account");
  });
});
