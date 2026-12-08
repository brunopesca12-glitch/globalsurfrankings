import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { expect206, expectPlays, recordMedia, sealFirstBallot, shot, signIn, signOut, waitingCount, type Surfer } from "./helpers";
import { recordTiming, timeToFirstFrame, timedGoto } from "./timings";

/**
 * Kai 07/12 18:43: the judging journey AS Pesca12's state, on the synthetic clone
 * cs50clonepesca12u00000001 (same ballots: 6 OPEN W49 + 8 OPEN W50, onboarded, adult, no own wave).
 * Pesca12's own account is never used. The clone password is read from a /dev/shm file only.
 */
const CLONE_EMAIL = "e2e-clone-pesca12@staging.gsr.invalid";
const pwFile = process.env.GSR_E2E_CLONE_PW_FILE ?? "/dev/shm/gsr-clone-pw";

function clone(): Surfer {
  return { name: "Clone Pesca12", email: CLONE_EMAIL, password: readFileSync(pwFile, "utf8").trim() };
}

test.describe.serial("Pesca12-clone judge", () => {
  let firstSrc = "";
  let firstCount = 0;

  test("sign-in → /judge lands on /judge/ballot, N of 8, clip plays, 206", async ({ page }, info) => {
    test.setTimeout(6 * 60_000);
    const media = recordMedia(page, info, "clone-judge");
    const t = Date.now();
    await signIn(page, clone());
    recordTiming(info, "clone-sign-in", Date.now() - t, { landed: new URL(page.url()).pathname });
    await timedGoto(page, info, "/judge");
    await expect(page).toHaveURL(/\/judge\/ballot/);
    const tNav = Date.now();
    await page.goto("/judge/ballot");
    await timeToFirstFrame(page, info, 'video[src*="/judge/media/"]', "judge-ballot");
    recordTiming(info, "goto /judge/ballot", Date.now() - tNav, {});
    const video = page.locator('video[src*="/judge/media/"]').first();
    await expect(video).toBeVisible();
    firstSrc = (await video.getAttribute("src")) ?? "";
    firstCount = await waitingCount(page);
    // 8 of 8 on the first run; each seal (one per project per run) may lower it until the draw refills.
    // The clone had 4 OPEN W50 ballots when D1 started (4 sealed by earlier runs); the draw can add more.
    expect(firstCount).toBeGreaterThanOrEqual(1);
    expect(firstCount).toBeLessThanOrEqual(8);
    await expect(page.getByTestId("judge-intro")).toHaveCount(0);
    await expectPlays(page, 'video[src*="/judge/media/"]');
    await shot(page, info, "clone-judge-01-ballot");
    expect206(page, media.statuses);
  });

  test("reload: same clip, same count", async ({ page }, info) => {
    await signIn(page, clone());
    await timedGoto(page, info, "/judge/ballot");
    await page.reload();
    await expect(page.locator('video[src*="/judge/media/"]').first()).toHaveAttribute("src", firstSrc);
    expect(await waitingCount(page)).toBe(firstCount);
    await shot(page, info, "clone-judge-02-reload");
  });

  test("seal the first ballot: count − 1, next wave loads", async ({ page }, info) => {
    test.setTimeout(8 * 60_000);
    const media = recordMedia(page, info, "clone-judge-seal");
    await signIn(page, clone());
    await page.goto("/judge/ballot");
    await sealFirstBallot(page);
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
    await timedGoto(page, info, "/judge/ballot");
    expect(await waitingCount(page)).toBe(firstCount - 1);
    const next = page.locator('video[src*="/judge/media/"][src$="/drawn"]').first();
    await expect(next).toBeVisible();
    expect(await next.getAttribute("src")).not.toBe(firstSrc);
    await shot(page, info, "clone-judge-03-after-seal");
    expect206(page, media.statuses);
  });

  test("rankings as the clone; logout", async ({ page }, info) => {
    await signIn(page, clone());
    const tRank = Date.now();
    await page.goto("/ranking");
    // Only where the page has a <video>: page.evaluate can hang for the whole test timeout on a
    // home page without one (run H1, chromium, 6 min).
    if (await page.locator("video").count()) await timeToFirstFrame(page, info, "video", "ranking");
    recordTiming(info, "goto /ranking", Date.now() - tRank, {});
    await shot(page, info, "clone-judge-04-ranking");
    await signOut(page);
  });
});
