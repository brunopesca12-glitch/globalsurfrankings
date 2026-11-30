import { beforeEach, describe, expect, it, vi } from "vitest";
import { rememberWatch, WATCH_FLOOR_MS, type WatchJar } from "@/lib/judge-watch";

const answers = vi.hoisted(() => ({ rows: [] as { duelId: string; userId: string }[] }));
const jar = vi.hoisted(() => {
  const map = new Map<string, string>();
  return {
    map,
    reset() {
      map.clear();
    },
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = jar.map.get(name);
      return value ? { value } : undefined;
    },
    getAll: () => [...jar.map.entries()].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => {
      if (!value) jar.map.delete(name);
      else jar.map.set(name, value);
    },
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "judge-1" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ suspendedAt: null, bannedAt: null }) },
    calibrationDuel: {
      findFirst: async () => ({ id: "duel-1", higher: "LEFT", leftEntryId: "left", rightEntryId: "right" }),
    },
    calibrationAnswer: {
      findFirst: async ({ where }: { where: { duelId: string; userId: string } }) =>
        answers.rows.find((row) => row.duelId === where.duelId && row.userId === where.userId) ?? null,
      create: async ({ data }: { data: { duelId: string; userId: string } }) => {
        if (answers.rows.some((row) => row.duelId === data.duelId && row.userId === data.userId)) {
          throw new Error("unique");
        }
        answers.rows.push({ duelId: data.duelId, userId: data.userId });
        return data;
      },
    },
  },
}));

vi.mock("@/lib/eye-record", () => ({
  loadEyeSnapshot: async () => ({
    score: 0,
    level: "Shorebreak",
    daily: 0,
    weekly: 0,
    freezes: 0,
    badges: [],
    calibrations: 0,
    calibrationHits: 0,
    streaksOpen: false,
  }),
  touchEyeDay: vi.fn(async () => undefined),
}));

vi.mock("@/lib/feed", () => ({
  loadJudgeCard: async () => ({ kind: "idle", pending: 0 }),
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ accuracy: null }),
}));

import { voteCalibration } from "@/app/actions/feed";
import { touchEyeDay } from "@/lib/eye-record";

const secret = "cal-watch-secret";

function watchedPair(at: number) {
  const store: WatchJar = {
    get: (name) => {
      const value = jar.map.get(name);
      return value ? { value } : undefined;
    },
    getAll: () => [...jar.map.entries()].map(([name, value]) => ({ name, value })),
    set: (name, value) => {
      if (!value) jar.map.delete(name);
      else jar.map.set(name, value);
    },
  };
  rememberWatch(store, { userId: "judge-1", ballotId: "eye:duel-1", entryId: "left", secret, now: at });
  rememberWatch(store, { userId: "judge-1", ballotId: "eye:duel-1", entryId: "right", secret, now: at });
}

describe("calibration answers", () => {
  beforeEach(() => {
    answers.rows = [];
    jar.reset();
    process.env.AUTH_SECRET = secret;
    vi.mocked(touchEyeDay).mockClear();
  });

  it("refuses a calibration vote that was not watched, and a repeated answer", async () => {
    const unwatched = await voteCalibration("duel-1", "LEFT");
    expect(unwatched.ok).toBe(false);
    expect(answers.rows).toHaveLength(0);

    const servedAt = Date.now() - WATCH_FLOOR_MS;
    watchedPair(servedAt);
    const first = await voteCalibration("duel-1", "LEFT");
    expect(first.ok).toBe(true);
    expect(first.correct).toBe(true);
    expect(touchEyeDay).toHaveBeenCalledTimes(1);

    const second = await voteCalibration("duel-1", "RIGHT");
    expect(second.ok).toBe(false);
    expect(second.correct).toBeNull();
    expect(answers.rows).toHaveLength(1);
    expect(touchEyeDay).toHaveBeenCalledTimes(1);
  });
});
