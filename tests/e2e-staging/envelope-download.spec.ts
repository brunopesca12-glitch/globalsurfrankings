import { expect, test, type Page } from "@playwright/test";

/**
 * Item C (Kai 09/12 10:28): the download button on the envelope. Read-only: no sign-in, no writes.
 * On each public screen that plays an enveloped wave, the download control is visible and downloads
 * the enveloped file (/media/entries/<id>/enveloped?download=1, Content-Disposition: attachment).
 * Desktop 1440x900 and mobile 390x844, in Chromium and WebKit (iPhone). Trace and video are off in the config.
 * On phones the overlay sits under the player, outside the <video> box, so iOS native controls cannot cover it.
 */
const POOL_RIDE_WATCH = "/videos/cmx9a0buk001ymk7htmrs4tz5";

async function expectDownload(page: Page, testId: string) {
  const link = page.locator(`[data-testid="${testId}"]`).first();
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  // Not covered: the element at the button's center is the button itself (iOS native controls sit over the video).
  const hit = await link.evaluate((a) => {
    const r = a.getBoundingClientRect();
    // A text link that wraps on two lines has a bounding box whose center falls between the lines;
    // test the center of each line box instead.
    const boxes = [...a.getClientRects()];
    const hits = (boxes.length ? boxes : [r]).map((q) => {
      const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      return t === a || a.contains(t) ? "self" : t ? t.tagName : "none";
    });
    return hits.every((h) => h === "self") ? "self" : hits.join(",");
  });
  expect(hit).toBe("self");
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/media\/entries\/[a-z0-9]+\/enveloped\?download=1$/);
  const engine = test.info().project.name;
  if (engine === "chromium") {
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), link.click()]);
    expect(download.suggestedFilename()).toMatch(/\.mp4$/);
    await download.cancel().catch(() => undefined);
  } else {
    // Playwright WebKit does not start a download from a clicked <a download> (checked 09/12: no request at all),
    // while a direct navigation to the same URL downloads. So in WebKit: the button is tappable (receives the click),
    // stays on the page, and its own URL is fetched and comes back as an attachment below.
    const before = page.url();
    await link.click();
    await page.waitForTimeout(1500);
    expect(page.url()).toBe(before);
    const dlPage = await page.context().newPage();
    const [download] = await Promise.all([
      dlPage.waitForEvent("download", { timeout: 30_000 }),
      dlPage.goto(href!).catch(() => null),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.mp4$/);
    await download.cancel().catch(() => undefined);
    await dlPage.close();
  }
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

test.describe("overlay outside the video box on phones, over the player on desktop", () => {
  test.use({ acceptDownloads: true });
  for (const [pn, path] of [
    ["watch", POOL_RIDE_WATCH],
    ["waves", "/lineup?theme=wave-pool"],
    ["rankings", "/ranking?theme=wave-pool&division=OPEN_M"],
  ] as const) {
    test(`${pn}: phone 390 puts the icon below the video; desktop keeps it bottom-left on the player`, async ({ page }) => {
      const phone = (page.viewportSize()?.width ?? 1440) < 768;
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const dl = page.locator('[data-testid="envelope-download"]').first();
      await dl.scrollIntoViewIfNeeded();
      const geo = await dl.evaluate((a) => {
        const d = a.getBoundingClientRect();
        const v = [...document.querySelectorAll("video:not([data-surf-poster])")]
          .map((x) => x.getBoundingClientRect())
          // the player of this card: the video whose bottom edge is closest to the icon
          .sort((p, q) => Math.abs(p.bottom - d.top) - Math.abs(q.bottom - d.top))[0];
        return { belowVideo: d.top >= v.bottom - 1, insideVideo: d.bottom <= v.bottom + 1 && d.top >= v.top - 1 };
      });
      if (phone) expect(geo.belowVideo).toBe(true);
      else expect(geo.insideVideo).toBe(true);
    });
  }
});

test.describe("phone width 390 in any engine", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("watch: icon is below the video", async ({ page }) => {
    await page.goto(POOL_RIDE_WATCH, { waitUntil: "domcontentloaded" });
    const dl = page.locator('[data-testid="envelope-download"]').first();
    await dl.scrollIntoViewIfNeeded();
    const below = await dl.evaluate((a) => {
      const d = a.getBoundingClientRect();
      const v = document.querySelector("video:not([data-surf-poster])")!.getBoundingClientRect();
      return d.top >= v.bottom - 1;
    });
    expect(below).toBe(true);
  });
});
