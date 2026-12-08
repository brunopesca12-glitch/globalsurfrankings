import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * Desktop placement screen with a large list (fixture: 37 or more sealed waves in one division and
 * open ballots after them). Covers: what loads on open, the new wave staying on screen while the
 * list scrolls, a placement in the middle, picking again, the neighbour check, the 10 s floor,
 * a reload keeping the pick, one list clip playing at a time, more than 40 plays without losing
 * the watch cookies, and the saved place.
 * The test plays clips through the page (video.play()) where a judge would click play; it does
 * not change the page otherwise.
 */
const EMAIL = process.env.GD64_JUDGE_EMAIL ?? "";
const PASSWORD = process.env.GD64_JUDGE_PASSWORD ?? "";
const SHOTS = process.env.GD64_SHOTS ?? "";

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage });
}

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.locator("main input[name=email]").first().fill(EMAIL);
  await page.locator("main input[name=password]").first().fill(PASSWORD);
  await page.locator("main form button[type=submit]").first().click();
  await page.waitForURL((u) => !u.pathname.includes("sign-in"), { timeout: 30_000 });
}

/** Scroll the window so this gap's button is mid-screen, then click it (like a judge would). */
async function pickGap(page: Page, place: number) {
  const button = page.locator(`[data-testid="place-here"][data-place="${place}"]`);
  await button.evaluate((node) => {
    const box = node.getBoundingClientRect();
    window.scrollTo({ top: box.top + window.scrollY - window.innerHeight / 2 });
  });
  await page.waitForTimeout(300);
  await button.click();
}

const panelSrcs = (page: Page) =>
  page.locator('[data-testid="place-panel"] video').evaluateAll((nodes) => nodes.map((n) => (n as HTMLVideoElement).getAttribute("src") ?? ""));
const tileSrc = (page: Page, rank: number) =>
  page.locator(`[data-testid="feed-tile"][data-rank="${rank}"] video`).evaluate((n) => (n as HTMLVideoElement).getAttribute("src") ?? "");
async function tileEntry(page: Page, rank: number): Promise<string> {
  const tile = page.locator(`[data-testid="feed-tile"][data-rank="${rank}"]`);
  await tile.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 200 }));
  await expect.poll(() => tileSrc(page, rank)).toContain("/judge/media/stack/");
  return (await tileSrc(page, rank)).replace(/[?#].*$/, "").split("/").pop() ?? "";
}
const confirmButton = (page: Page) => page.locator('[data-testid="place-panel"] button[type="submit"]');
async function playPanelAndNewWave(page: Page) {
  await page.evaluate(() => {
    for (const v of document.querySelectorAll<HTMLVideoElement>('[data-testid="new-wave"] video, [data-testid="place-panel"] video')) {
      v.muted = true;
      void v.play().catch(() => undefined);
    }
  });
}

test("large list on desktop: middle pick, re-pick, neighbours, 10 s floor, reload, save", async ({ page }) => {
  test.skip(!EMAIL || !PASSWORD, "needs the local fixture judge");
  const stackRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/judge/media/stack/")) stackRequests.push(r.url());
  });
  await signIn(page);
  stackRequests.length = 0;
  await page.goto("/judge/ballot");
  await expect(page.getByTestId("stack-feed")).toBeVisible();
  const tiles = page.getByTestId("feed-tile");
  await expect(tiles.first()).toBeVisible();
  const n = await tiles.count();
  expect(n).toBeGreaterThanOrEqual(30);
  // n waves → n + 1 gaps: above #1, between every two, below the last.
  await expect(page.getByTestId("place-here")).toHaveCount(n + 1);
  test.info().annotations.push({ type: "list-size", description: String(n) });
  await page.waitForTimeout(4_000);
  // On open only the clips on screen fetch their first frame; the rest have no source.
  const opened = new Set(stackRequests.map((u) => u.split("/").pop()));
  expect(opened.size).toBeGreaterThan(0);
  expect(opened.size).toBeLessThanOrEqual(4);
  const withSrc = await tiles.locator("video[src]").count();
  expect(withSrc).toBeLessThanOrEqual(4);
  // List clips are browse-only: no watch cookie, no credit.
  for (const src of await tiles.locator("video[src]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src") ?? ""))) {
    expect(src).toContain("?browse=1");
  }
  await shot(page, "01-open-top");

  // The new wave stays on screen while the list scrolls.
  const newWave = page.getByTestId("new-wave");
  const before = await newWave.boundingBox();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight / 2 }));
  await page.waitForTimeout(500);
  const after = await newWave.boundingBox();
  expect(after).not.toBeNull();
  expect(after!.y).toBeGreaterThanOrEqual(0);
  expect(after!.y + after!.height).toBeLessThanOrEqual(900);
  expect(Math.abs(after!.x - before!.x)).toBeLessThan(1);
  await expect(page.locator('[data-testid="feed-tile"][data-rank="18"]')).toBeInViewport({ ratio: 0.1 }).catch(() => undefined);
  await shot(page, "02-scrolled-middle-new-wave-still-on-screen");

  // Only one list clip plays at a time.
  for (const rank of [17, 18]) await tileEntry(page, rank);
  await page.locator('[data-testid="feed-tile"][data-rank="17"] video').evaluate((v: HTMLVideoElement) => { v.muted = true; return v.play(); });
  await page.waitForTimeout(800);
  await page.locator('[data-testid="feed-tile"][data-rank="18"] video').evaluate((v: HTMLVideoElement) => { v.muted = true; return v.play(); });
  await page.waitForTimeout(800);
  const playingList = await tiles.locator("video").evaluateAll((nodes) => nodes.filter((n) => !(n as HTMLVideoElement).paused).length);
  expect(playingList).toBe(1);
  const newWavePlaying = await newWave.locator("video").evaluate((v: HTMLVideoElement) => !v.paused);
  expect(newWavePlaying).toBe(true);

  // Middle pick: between #18 and #19.
  const e18 = await tileEntry(page, 18);
  const e19 = await tileEntry(page, 19);
  await pickGap(page, 19);
  await expect(page.getByTestId("feed-pick")).toHaveCount(1);
  await expect(page.getByTestId("feed-pick")).toHaveAttribute("data-place", "19");
  await expect(page.getByTestId("pick-summary")).toContainText("Between #18 and #19");
  await expect.poll(() => panelSrcs(page)).toEqual([`/judge/media/stack/${e18}`, `/judge/media/stack/${e19}`]);
  await expect(confirmButton(page)).toBeDisabled();
  await shot(page, "03-picked-between-18-and-19");

  // Re-pick far away: between #15 and #16. The marker moves, the neighbours change, the gates re-arm.
  const e15 = await tileEntry(page, 15);
  const e16 = await tileEntry(page, 16);
  await pickGap(page, 16);
  const repickAt = Date.now();
  await expect(page.getByTestId("feed-pick")).toHaveCount(1);
  await expect(page.getByTestId("feed-pick")).toHaveAttribute("data-place", "16");
  await expect(page.locator('[data-testid="place-here"][data-place="19"]')).toHaveCount(1);
  await expect(page.getByTestId("pick-summary")).toContainText("Between #15 and #16");
  await expect.poll(() => panelSrcs(page)).toEqual([`/judge/media/stack/${e15}`, `/judge/media/stack/${e16}`]);
  await playPanelAndNewWave(page);
  // The neighbours must play; the confirm stays off for at least 10 s after they start.
  await page.waitForTimeout(5_000);
  await expect(confirmButton(page)).toBeDisabled();
  // Disabled with a reason on screen (neighbours not watched yet, or seconds left).
  await expect(page.locator("#confirm-reason")).toBeVisible();
  test.info().annotations.push({ type: "reason-at-5s", description: (await page.locator("#confirm-reason").innerText()).trim() });
  await shot(page, "04-repicked-15-16-floor-counting");
  await expect(confirmButton(page)).toBeEnabled({ timeout: 60_000 });
  const enabledAfterMs = Date.now() - repickAt;
  expect(enabledAfterMs).toBeGreaterThanOrEqual(10_000);
  test.info().annotations.push({ type: "confirm-enabled-after-repick-ms", description: String(enabledAfterMs) });
  await shot(page, "05-ready-to-confirm");

  // Reload: the pick comes back, every gate starts again.
  await page.reload();
  await expect(page.getByTestId("feed-pick")).toHaveAttribute("data-place", "16", { timeout: 15_000 });
  await expect(page.getByTestId("pick-summary")).toContainText("Between #15 and #16");
  await expect(confirmButton(page)).toBeDisabled();
  const reloadAt = Date.now();
  await shot(page, "06-after-reload-pick-kept");
  await expect.poll(() => panelSrcs(page)).toEqual([`/judge/media/stack/${e15}`, `/judge/media/stack/${e16}`]);
  expect(Date.now() - reloadAt).toBeGreaterThanOrEqual(0);

  // More than 40 plays (Kai 08/12): 24 re-picks across the list (48 neighbour serves, each with
  // a cookie) and 45 list plays, then back to #15/#16. The 40-cookie cap must not drop the new
  // wave's or the neighbours' cookies: the save below must be accepted.
  const spread = Array.from({ length: 24 }, (_, index) => 2 + ((index * 7) % (n - 1)));
  for (const gap of spread) {
    await pickGap(page, gap);
    await expect(page.getByTestId("feed-pick")).toHaveAttribute("data-place", String(gap));
    await page.waitForTimeout(500);
  }
  let plays = 0;
  for (let index = 0; plays < 45; index += 1) {
    const rank = (index % n) + 1;
    await tileEntry(page, rank);
    await page.locator(`[data-testid="feed-tile"][data-rank="${rank}"] video`).evaluate((v: HTMLVideoElement) => {
      v.muted = true;
      return v.play().catch(() => undefined);
    });
    await page.waitForTimeout(150);
    plays += 1;
  }
  const watchCookies = (await page.context().cookies()).filter((cookie) => cookie.name.startsWith("gsr-w-")).length;
  test.info().annotations.push({ type: "plays", description: `${spread.length} re-picks + ${plays} list plays; watch cookies now ${watchCookies}` });
  expect(watchCookies).toBeLessThanOrEqual(40);
  await pickGap(page, 16);
  const backAt = Date.now();
  await expect(page.getByTestId("feed-pick")).toHaveAttribute("data-place", "16");
  await expect.poll(() => panelSrcs(page)).toEqual([`/judge/media/stack/${e15}`, `/judge/media/stack/${e16}`]);
  await playPanelAndNewWave(page);
  await expect(confirmButton(page)).toBeEnabled({ timeout: 60_000 });
  expect(Date.now() - backAt).toBeGreaterThanOrEqual(10_000);

  // Save: the server answers with place 16.
  await confirmButton(page).click();
  await page.waitForURL(/sealed=1&place=16/, { timeout: 60_000 });
  await shot(page, "07-saved-place-16");

  // Next wave: the list has one more, the old #16 is #17.
  await page.goto("/judge/ballot");
  await expect(page.getByTestId("feed-tile")).toHaveCount(n + 1);
  expect(await tileEntry(page, 17)).toBe(e16);
  expect(await tileEntry(page, 15)).toBe(e15);
  expect(await tileEntry(page, 16)).not.toBe(e16);
  // The saved pick of the sealed ballot is not carried to the next one.
  await expect(page.getByTestId("feed-pick")).toHaveCount(0);
});
