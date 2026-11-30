import { beforeEach, describe, expect, it, vi } from "vitest";

const answers = vi.hoisted(() => ({ rows: [] as { duelId: string; userId: string }[] }));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "judge-1" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    calibrationDuel: {
      findFirst: async () => ({ id: "duel-1", higher: "LEFT" }),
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

describe("calibration answers", () => {
  beforeEach(() => {
    answers.rows = [];
    vi.mocked(touchEyeDay).mockClear();
  });

  it("refuses a second answer for the same duel", async () => {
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
