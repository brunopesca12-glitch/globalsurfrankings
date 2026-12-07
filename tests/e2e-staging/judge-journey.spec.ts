import { expect, test } from "@playwright/test";
import { LOCAL_NO_BLOB, expect206, expectPlays, newSurfer, recordMedia, sealFirstBallot, shot, signIn, signOut, signUp, waitingCount, type Surfer } from "./helpers";

/**
 * Item 1 (Kai 05/12 21:14 + 07/12 08:47): a synthetic judge in Pesca12's state (adult, no own
 * wave, never pressed Start) lands on the first ballot with the clip loaded. Run twice: cold, then
 * after a reload and a fresh sign-in. Pesca12's own account is never used.
 */
test.describe.serial("synthetic judge in Pesca12's state", () => {
  let judge: Surfer;
  let firstSrc = "";
  let firstCount = 0;

  test("cold: sign-up → /judge/ballot with clip, intro line, 'N of 8 waiting', HTTP 206", async ({ page }, info) => {
    judge = newSurfer("judge", info.project.name);
    const media = recordMedia(page, info, "judge-cold");
    await signUp(page, judge);
    // #170: the post-sign-up destination is the ballot itself (first ballot view = intro shown once).
    await expect(page).toHaveURL(/\/judge\/ballot/);
    const video = page.locator('video[src*="/judge/media/"]').first();
    await expect(video).toBeVisible();
    firstSrc = (await video.getAttribute("src")) ?? "";
    await expect(page.getByTestId("judge-intro")).toBeVisible();
    firstCount = await waitingCount(page);
    expect(firstCount).toBeGreaterThanOrEqual(1);
    expect(firstCount).toBeLessThanOrEqual(8);
    await expectPlays(page, 'video[src*="/judge/media/"]');
    await shot(page, info, "judge-01-cold-ballot");
    expect206(page, media.statuses);
    // /judge (the section link) also lands on the same ballot.
    await page.goto("/judge");
    await expect(page).toHaveURL(/\/judge\/ballot/);
    await expect(page.locator('video[src*="/judge/media/"]').first()).toHaveAttribute("src", firstSrc);
  });

  test("dismiss intro; reload: same clip, no intro, same count", async ({ page }, info) => {
    await signIn(page, judge);
    await page.goto("/judge/ballot");
    // Onboarding was marked on first view, so the intro is gone already; dismiss if still shown.
    const intro = page.getByTestId("judge-intro");
    if (await intro.isVisible()) await page.getByRole("button", { name: /Got it|Entendi/ }).click();
    await page.reload();
    await expect(page.getByTestId("judge-intro")).toHaveCount(0);
    await expect(page.locator('video[src*="/judge/media/"]').first()).toHaveAttribute("src", firstSrc);
    // The draw fills the week one batch (one division) per visit, so the queue may have grown
    // from the first view up to 8; it never shrinks without a seal and never passes 8.
    const reloaded = await waitingCount(page);
    expect(reloaded).toBeGreaterThanOrEqual(firstCount);
    expect(reloaded).toBeLessThanOrEqual(8);
    await page.reload();
    expect(await waitingCount(page)).toBe(reloaded);
    firstCount = reloaded;
    await shot(page, info, "judge-02-reload-no-intro");
  });

  test("seal the first ballot: the counter goes down by one, next wave loads", async ({ page }, info) => {
    test.setTimeout(8 * 60_000);
    test.skip(LOCAL_NO_BLOB, "Sealing needs the clip to play; staging only.");
    const media = recordMedia(page, info, "judge-seal");
    await signIn(page, judge);
    await page.goto("/judge/ballot");
    await sealFirstBallot(page);
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
    await page.goto("/judge/ballot");
    if (firstCount > 1) {
      expect(await waitingCount(page)).toBe(firstCount - 1);
      const next = page.locator('video[src*="/judge/media/"][src$="/drawn"]').first();
      await expect(next).toBeVisible();
      expect(await next.getAttribute("src")).not.toBe(firstSrc);
    }
    await shot(page, info, "judge-03-after-seal");
    expect(media.statuses.some((status) => status === 206)).toBe(true);
  });

  test("PT locale + logout", async ({ page }, info) => {
    await signIn(page, judge);
    await page.goto("/pt");
    await expect(page.locator("html")).toHaveAttribute("lang", /pt/);
    await shot(page, info, "judge-04-pt-home");
    await signOut(page);
    await page.goto("/judge/ballot");
    await expect(page).toHaveURL(/sign-in/);
  });
});
