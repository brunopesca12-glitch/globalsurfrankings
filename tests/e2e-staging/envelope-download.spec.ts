import { expect, test, type Page } from "@playwright/test";

/**
 * Item C (Kai 09/12 10:28): the download button on the envelope. Read-only: no sign-in, no writes.
 * On each public screen that plays an enveloped wave, the download control is visible and downloads
 * the enveloped file (/media/entries/<id>/enveloped?download=1, Content-Disposition: attachment).
 * Desktop 1440x900 and mobile 390x844. Trace and video are off in the config.
 */
const POOL_RIDE_WATCH = "/videos/cmx9a0buk001ymk7htmrs4tz5";

async function expectDownload(page: Page, testId: string) {
  const link = page.locator(`[data-testid="${testId}"]`).first();
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/media\/entries\/[a-z0-9]+\/enveloped\?download=1$/);
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), link.click()]);
  expect(download.suggestedFilename()).toMatch(/\.mp4$/);
  await download.cancel().catch(() => undefined);
  const res = await page.request.get(href!, { headers: { range: "bytes=0-0" } });
  expect([200, 206]).toContain(res.status());
  expect(res.headers()["content-disposition"] ?? "").toMatch(/attachment/);
}

for (const [tag, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile390", { width: 390, height: 844 }],
] as const) {
  test.describe(`envelope download (${tag})`, () => {
    test.use({ viewport, acceptDownloads: true });

    test("watch page: overlay on the player and text link next to the name", async ({ page }) => {
      await page.goto(POOL_RIDE_WATCH, { waitUntil: "domcontentloaded" });
      await expectDownload(page, "envelope-download");
      await expectDownload(page, "watch-download");
    });

    test("Waves (Pool Ride): overlay and text link", async ({ page }) => {
      await page.goto("/lineup?theme=wave-pool", { waitUntil: "domcontentloaded" });
      await expectDownload(page, "envelope-download");
      await expectDownload(page, "lineup-download");
    });

    test("Rankings (Pool Ride): overlay and text link", async ({ page }) => {
      await page.goto("/ranking?theme=wave-pool&division=OPEN_M", { waitUntil: "domcontentloaded" });
      await expectDownload(page, "envelope-download");
      await expectDownload(page, "ranking-download");
    });
  });
}
