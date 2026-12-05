import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leaveAfterSeal, leaveSavedForNextWave, needsFreshJudgeLoad, SOFT_LEAVE_FALLBACK_MS } from "@/lib/place-confirm";

describe("after a seal the saved screen opens in-app, with a full-load fallback", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("navigates in-app at once and does not full-load when the saved screen lands", () => {
    const soft = vi.fn();
    const hard = vi.fn();
    const cleanup = leaveAfterSeal("/judge/ballot?sealed=1&place=2", soft, hard);
    expect(soft).toHaveBeenCalledWith("/judge/ballot?sealed=1&place=2");
    vi.advanceTimersByTime(SOFT_LEAVE_FALLBACK_MS - 1);
    cleanup(); // the saved screen replaced the board
    vi.advanceTimersByTime(60_000);
    expect(hard).not.toHaveBeenCalled();
  });

  it("full-loads the same address if the in-app move has not landed after 8 s", () => {
    const soft = vi.fn();
    const hard = vi.fn();
    leaveAfterSeal("/pt/judge/ballot?sealed=1&place=1", soft, hard);
    vi.advanceTimersByTime(SOFT_LEAVE_FALLBACK_MS);
    expect(hard).toHaveBeenCalledTimes(1);
    expect(hard).toHaveBeenCalledWith("/pt/judge/ballot?sealed=1&place=1");
    expect(SOFT_LEAVE_FALLBACK_MS).toBe(8_000);
  });

  it("full-loads at once if the in-app move throws", () => {
    const hard = vi.fn();
    leaveAfterSeal(
      "/judge/ballot?sealed=1",
      () => {
        throw new Error("router");
      },
      hard,
    );
    expect(hard).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(hard).toHaveBeenCalledTimes(1);
  });
});

describe("Confirm answers without a page re-render", () => {
  const action = readFileSync("app/actions/ballot.ts", "utf8");
  const body = action.slice(action.indexOf("export async function placeWaveState"), action.indexOf("export async function undoPlacement"));

  it("ignores the legacy watch cookie without writing it", () => {
    expect(body).toContain("cookie.name !== LEGACY_WATCH_COOKIE");
    expect(body).toContain("placeOnStackResult(session.user.id, ballotId, place, watched)");
  });

  it("the media routes still clear the legacy cookie", () => {
    const watch = readFileSync("lib/judge-watch.ts", "utf8");
    const remember = watch.slice(watch.indexOf("export function rememberWatch"));
    expect(remember).toContain("clearLegacyWatch(jar)");
    for (const route of ["app/judge/media/[ballotId]/[side]/route.ts", "app/judge/media/stack/[entryId]/route.ts"]) {
      expect(readFileSync(route, "utf8")).toContain("rememberWatch(jar");
    }
  });
});

describe("fewer round trips on the ballot render", () => {
  it("one cached user read shared by the layout, the page and the queue", () => {
    const user = readFileSync("lib/judge-user.ts", "utf8");
    expect(user).toContain("export const judgeUser = cache(");
    expect(readFileSync("app/judge/layout.tsx", "utf8")).toContain("judgeUser(session.user.id)");
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("judgeUser(session.user.id)");
    expect(page).not.toContain("prisma.user.findUnique");
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    const ensure = queue.slice(queue.indexOf("export const ensureWeeklyQueue"), queue.indexOf("export async function readWeeklyQueue"));
    expect(ensure).toContain("Promise.all([judgeUser(userId), loadJudgeContext(), readOwnBallots(userId)])");
    expect(ensure).not.toContain("prisma.user.findUnique");
    const read = queue.slice(queue.indexOf("async function readJudgeSession"));
    expect(read.slice(0, 200)).toContain("await judgeUser(userId)");
  });

  it("the page reads the queue and the judge's waves together", () => {
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("const [queue, waves] = await Promise.all([");
  });

  it("a placement is one UPDATE, not one per ballot", () => {
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    const once = queue.slice(queue.indexOf("async function placeOnStackOnce"), queue.indexOf("export function canReverseSeal"));
    expect(once).not.toContain("tx.ballot.update(");
    expect(once).toContain('UPDATE "Ballot" AS b');
    expect(once).toContain("unnest(${next}::text[], ${ranks}::int[])");
    expect(once).toContain('b."userId" = ${userId}');
    expect(once).toContain('if (changed !== next.length) throw new Error("place update count")');
  });
});

describe("header badge follows the judging page", () => {
  it("the page sends the header's own count on every render branch", () => {
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("headerJudgeCount(session.user.id).catch(() => null)");
    expect(page.split("<JudgePendingSync count={await pendingCount} />").length - 1).toBe(5);
    const header = readFileSync("components/Header.tsx", "utf8");
    expect(header).toContain("<JudgeBadge initial={pending} />");
    const badge = readFileSync("components/JudgeBadge.tsx", "utf8");
    expect(badge).toContain("window.dispatchEvent(new CustomEvent(JUDGE_PENDING_EVENT");
    expect(badge).toContain("window.addEventListener(JUDGE_PENDING_EVENT");
  });
});

describe("Next wave after a soft-nav Saved screen", () => {
  it("full-loads a fresh ballot instead of reusing the cached /judge/ballot payload", () => {
    // After router.replace to the saved screen, the Next client cache still holds the
    // pre-seal RSC for /judge/ballot: the same already-sealed ballot, shown as "0 of 3".
    const cache = new Map<string, string>([["/judge/ballot", "sealed-ballot-1"]]);
    leaveAfterSeal(
      "/judge/ballot?sealed=1&place=1",
      (href) => {
        cache.set(href, "saved-screen");
      },
      vi.fn(),
    );
    expect(cache.get("/judge/ballot?sealed=1&place=1")).toBe("saved-screen");
    expect(cache.get("/judge/ballot")).toBe("sealed-ballot-1");

    // A soft Next wave (Link / router.push) would reuse that cached payload — the S1 bug.
    expect(cache.get("/judge/ballot")).toBe("sealed-ballot-1");

    const hard = vi.fn((href: string) => {
      cache.set(new URL(href, "https://gsr.surf").pathname, "open-ballot-2");
    });
    leaveSavedForNextWave("/judge/ballot", hard);
    expect(hard).toHaveBeenCalledWith("/judge/ballot");
    expect(cache.get("/judge/ballot")).toBe("open-ballot-2");
    expect(cache.get("/judge/ballot")).not.toBe("sealed-ballot-1");
  });

  it("the Saved screen Next wave and Keep judging use a full-load link, not a Next Link", () => {
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain('import { FreshJudgeNav, NextWaveLink } from "@/components/NextWaveLink"');
    expect(page).toContain("<FreshJudgeNav />");
    expect(page).toContain("<NextWaveLink href={judgeHomeRedirect(locale)}");
    expect(page).toContain("{t.nextWave}");
    expect(page).toContain("{c.keepJudging}");
    const nextBlock = page.slice(page.indexOf("{t.nextWave}") - 180, page.indexOf("{t.nextWave}") + 30);
    expect(nextBlock).toContain("NextWaveLink");
    expect(nextBlock).not.toContain("<Link href={judgeHomeRedirect");
    const link = readFileSync("components/NextWaveLink.tsx", "utf8");
    expect(link).toContain("leaveSavedForNextWave(href, (next) => window.location.assign(next))");
  });

  it("needs a full load for the desk and the next ballot, not for the saved screen", () => {
    expect(needsFreshJudgeLoad("/judge/ballot")).toBe(true);
    expect(needsFreshJudgeLoad("/pt/judge/ballot")).toBe(true);
    expect(needsFreshJudgeLoad("/judge")).toBe(true);
    expect(needsFreshJudgeLoad("/pt/judge")).toBe(true);
    expect(needsFreshJudgeLoad("/judge/ballot?sealed=1&place=1")).toBe(false);
    expect(needsFreshJudgeLoad("/pt/judge/ballot?sealed=1")).toBe(false);
    expect(needsFreshJudgeLoad("/enter")).toBe(false);
  });
});
