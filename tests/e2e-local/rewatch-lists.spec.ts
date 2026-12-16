import { expect, test } from "@playwright/test";

/**
 * Item 3. Local server only (tests/e2e-local/playwright.config.ts, JUnit reporter).
 * Empty list: no neighbour line, the confirm button counts down, then enables after the floor.
 * Filled list: the rewatch line is on the screen. The watch wait stays (Pendência B).
 */
const EMAIL = process.env.GD64_JUDGE_EMAIL ?? "";
const PASSWORD = process.env.GD64_JUDGE_PASSWORD ?? "";
const EMPTY_EMAIL = process.env.GD89_EMPTY_EMAIL ?? "";
const EMPTY_PASSWORD = process.env.GD89_EMPTY_PASSWORD ?? "";

async function signIn(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.locator("main input[name=email]").first().fill(email);
  await page.locator("main input[name=password]").first().fill(password);
  await page.locator("main form button[type=submit]").first().click();
  await page.waitForURL((url) => !url.pathname.includes("sign-in"), { timeout: 30_000 });
}

test("filled list asks to rewatch the wave above and the wave below", async ({ page }) => {
  test.skip(!EMAIL || !PASSWORD, "needs the local fixture judge");
  await signIn(page, EMAIL, PASSWORD);
  await page.goto("/judge/ballot");
  await expect(page.getByText("Rewatch the wave above and the wave below, then confirm.")).toBeVisible();
});

test("empty list hides the neighbour line and enables confirm after the minimum watch", async ({ page }) => {
  test.skip(!EMPTY_EMAIL || !EMPTY_PASSWORD, "needs a local judge whose list is empty");
  await signIn(page, EMPTY_EMAIL, EMPTY_PASSWORD);
  await page.goto("/judge/ballot");
  await expect(page.getByText("Watch the wave, then confirm.")).toBeVisible();
  await expect(page.getByText(/Rewatch the wave above/)).toHaveCount(0);
  await page.getByRole("button", { name: "Place this wave first" }).click();
  const confirm = page.locator('[data-testid="place-panel"] button[type="submit"]');
  await expect(confirm).toBeDisabled();
  await expect(confirm).toContainText(/Watch \d+ more s|Play the new wave/);
  await page.evaluate(() => {
    for (const video of document.querySelectorAll<HTMLVideoElement>('[data-testid="new-wave"] video')) {
      video.muted = true;
      Object.defineProperty(video, "duration", { value: 2 });
      video.currentTime = 2;
      video.dispatchEvent(new Event("timeupdate"));
    }
  });
  await expect(confirm).toBeEnabled({ timeout: 15_000 });
});
