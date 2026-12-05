import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLACE_IDLE } from "@/lib/place-confirm";
import { LEGACY_WATCH_COOKIE } from "@/lib/judge-watch";

const mocks = vi.hoisted(() => ({
  set: vi.fn(),
  getAll: vi.fn(),
  placeOnStackResult: vi.fn(),
  judgeMediaRefusesBallot: vi.fn(),
  waveLeftJudging: vi.fn(),
  getLocale: vi.fn(),
  auth: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    getAll: mocks.getAll,
    set: mocks.set,
  }),
  headers: async () => ({ get: () => null }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/locale", () => ({
  getLocale: mocks.getLocale,
}));

vi.mock("@/lib/judge-media-guard", () => ({
  judgeMediaRefusesBallot: mocks.judgeMediaRefusesBallot,
}));

vi.mock("@/lib/judge-queue", () => ({
  waveLeftJudging: mocks.waveLeftJudging,
  placeOnStackResult: mocks.placeOnStackResult,
  applyBallotComparison: vi.fn(),
  placeOnStack: vi.fn(),
  saveRankingOrder: vi.fn(),
  sealFinishedBallot: vi.fn(),
  undoBallotComparison: vi.fn(),
  undoStackPlacement: vi.fn(),
}));

import { placeWaveState } from "@/app/actions/ballot";

describe("placeWaveState sealing the last OPEN wave (N1)", () => {
  beforeEach(() => {
    mocks.set.mockReset();
    mocks.getAll.mockReset();
    mocks.placeOnStackResult.mockReset();
    mocks.judgeMediaRefusesBallot.mockReset();
    mocks.waveLeftJudging.mockReset();
    mocks.getLocale.mockReset();
    mocks.auth.mockReset();
    mocks.revalidatePath.mockReset();

    mocks.auth.mockResolvedValue({ user: { id: "judge-1" } });
    mocks.getLocale.mockResolvedValue("en");
    mocks.judgeMediaRefusesBallot.mockResolvedValue(false);
    mocks.waveLeftJudging.mockResolvedValue(false);
    mocks.getAll.mockReturnValue([
      { name: LEGACY_WATCH_COOKIE, value: "legacy" },
      { name: "gsr-watch-keep", value: "ok" },
    ]);
  });

  it("returns the Saved href and does not write a cookie that would remount EmptyList", async () => {
    mocks.placeOnStackResult.mockResolvedValue({ outcome: "sealed" });
    const form = new FormData();
    form.set("ballotId", "ballot-1");
    form.set("place", "2");
    const state = await placeWaveState(PLACE_IDLE, form);
    expect(state).toEqual({ status: "sealed", href: "/judge/ballot?sealed=1&place=2" });
    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.placeOnStackResult).toHaveBeenCalledWith("judge-1", "ballot-1", 2, [
      { name: "gsr-watch-keep", value: "ok" },
    ]);
  });

  it("uses the PT Saved href when the locale is Portuguese", async () => {
    mocks.getLocale.mockResolvedValue("pt");
    mocks.placeOnStackResult.mockResolvedValue({ outcome: "sealed" });
    const form = new FormData();
    form.set("ballotId", "ballot-1");
    form.set("place", "1");
    const state = await placeWaveState(PLACE_IDLE, form);
    expect(state).toEqual({ status: "sealed", href: "/pt/judge/ballot?sealed=1&place=1" });
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
