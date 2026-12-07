import { statSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  MAX_UPLOAD_BYTES,
  uploadFileFor,
  LOCAL_NO_BLOB,
  expect206,
  expectPlays,
  headerButton,
  newSurfer,
  recordMedia,
  shot,
  signIn,
  signOut,
  signUp,
  type Surfer,
} from "./helpers";

/**
 * Items 3–5 (Kai 07/12 08:47): a brand-new surfer signs up, uploads a wave (≤64 MB) to the staging
 * private store, sees it as their own with its status, edits the profile, switches PT/EN, logs out,
 * signs back in after a reload, and checks rankings, an athlete page and playback.
 */
test.describe.serial("brand-new surfer", () => {
  let surfer: Surfer;
  let uploaded = false;

  test("cold: sign-up lands signed in; forgot-password page answers", async ({ page }, info) => {
    surfer = newSurfer("surfer", info.project.name);
    await signUp(page, surfer);
    await expect(page).toHaveURL(/\/judge|\/enter|\/my-waves|\/$/);
    await shot(page, info, "surfer-01-after-signup");
    const other = await page.context().browser()!.newContext({ ...info.project.use, baseURL: info.project.use.baseURL });
    const anon = await other.newPage();
    // One WebKit run hung 6 min on this first request of a fresh context (run A, 07/12): bound it, retry once.
    await anon.goto("/forgot-password", { timeout: 60_000 }).catch(() => anon.goto("/forgot-password", { timeout: 60_000 }));
    await expect(anon.locator('input[name="email"]')).toBeVisible();
    await other.close();
  });



  test("profile edit + PT/EN", async ({ page }, info) => {
    await signIn(page, surfer);
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");
    const city = page.locator('input[name="city"]');
    if (await city.count()) {
      await city.fill("Niterói");
      await city.locator("xpath=ancestor::form").locator('button[type="submit"]').first().click();
      await expect(page.getByText(/Profile saved|Perfil salvo/)).toBeVisible();
      await page.reload();
      await expect(page.locator('input[name="city"]')).toHaveValue("Niterói");
    }
    await page.goto("/pt/profile");
    await expect(page.locator("html")).toHaveAttribute("lang", /pt/);
    await shot(page, info, "surfer-05-profile-pt");
    // The locale sticks (cookie); the EN switch brings English back.
    await headerButton(page, /^EN$/);
    await expect(page.locator("html")).toHaveAttribute("lang", /^en/);
    await expect(page).toHaveURL(/\/profile/);
  });

  test("submit a wave ≤64 MB → My waves shows it as mine with a status", async ({ page }, info) => {
    test.setTimeout(10 * 60_000);
    test.skip(LOCAL_NO_BLOB, "Local server has no Blob store; this step runs on staging only.");
    const uploadFile = uploadFileFor(info.project.name);
    expect(statSync(uploadFile).size).toBeLessThanOrEqual(MAX_UPLOAD_BYTES);
    await signIn(page, surfer);
    await page.goto("/enter");
    const theme = page.locator('select[name="theme"]');
    const values = await theme.locator("option").evaluateAll((options) =>
      (options as HTMLOptionElement[]).map((option) => option.value).filter(Boolean),
    );
    expect(values.length).toBeGreaterThan(0);
    await theme.selectOption(values[0]!);
    await page.locator('input[name="environment"]').first().check();
    await page.locator('input[name="video"]').setInputFiles(uploadFile);
    await page.locator('input[name="spot"]').fill("Itacoatiara");
    for (const box of await page.locator('main form input[type="checkbox"][required]').all()) {
      if (await box.isVisible()) await box.check();
    }
    await expect(page.getByRole("alert").filter({ hasText: /too large|grande demais/i })).toHaveCount(0);
    await shot(page, info, "surfer-02-enter-filled");
    await page.locator('main form button[type="submit"]').filter({ visible: true }).last().click();
    // Fail fast on a refusal (duplicate, quota, unreadable) instead of waiting out the upload timeout.
    const refusal = page.locator('main form [role="alert"]').filter({ hasText: /\S/ }).first();
    const outcome = await Promise.race([
      page.waitForURL(/\/my-waves/, { timeout: 8 * 60_000 }).then(() => "my-waves"),
      refusal.waitFor({ state: "visible", timeout: 8 * 60_000 }).then(async () => `refused: ${(await refusal.innerText()).trim()}`),
    ]);
    expect(outcome).toBe("my-waves");
    uploaded = true;
    await expect(page.locator("main")).toContainText(/Submitted|Inscrita|Awaiting|Aguardando|review|análise/i);
    await shot(page, info, "surfer-03-my-waves");
  });

  test("after reload: sign in again, My waves still shows the wave and its clip plays (206)", async ({ page }, info) => {
    test.skip(LOCAL_NO_BLOB, "Local server has no Blob store; this step runs on staging only.");
    test.skip(!uploaded, "No wave was stored in the upload step (see that step's failure).");
    const media = recordMedia(page, info, "surfer-own-wave");
    await signIn(page, surfer);
    await page.goto("/my-waves");
    await page.reload();
    // A wave awaiting review has no public /videos/<id> page (only PLACED waves do). The owner's own
    // media route is /media/entries/<id>; the receipt link carries the id.
    const receipt = page.locator('a[href^="/videos/"][href$="/receipt"]').first();
    await expect(receipt).toBeVisible();
    const id = (await receipt.getAttribute("href"))!.split("/")[2]!;
    await page.evaluate((entryId) => {
      const v = document.createElement("video");
      v.id = "e2e-own-wave";
      v.src = `/media/entries/${entryId}`;
      v.controls = true;
      v.muted = true;
      v.playsInline = true;
      v.style.cssText = "position:fixed;top:80px;left:8px;width:320px;z-index:99999;background:#000";
      document.body.appendChild(v);
    }, id);
    await expectPlays(page, "video#e2e-own-wave");
    await shot(page, info, "surfer-04-own-video");
    expect206(page, media.statuses, "video#e2e-own-wave, video");
  });

  test("rankings: real rows with a playable clip; athlete page; playback 206", async ({ page }, info) => {
    const media = recordMedia(page, info, "rankings");
    await page.goto("/ranking");
    await shot(page, info, "surfer-06-ranking");
    const clip = page.getByTestId("ranking-clip");
    test.skip(LOCAL_NO_BLOB && (await clip.count()) === 0, "Local dry-run has no ranked rows.");
    // On staging this fails while /ranking is still in example mode (no Season One placements).
    expect(await clip.count(), "/ranking is in example mode: no ranked row with a clip").toBeGreaterThan(0);
    // Five rows preload five 10–20 MB files at once (moov atom at the end), and on a slow link the first
    // clip starves (run A, 07/12: 0 s played in 60 s). Release the other rows, then prove the first plays.
    await page.getByTestId("ranking-clip").evaluateAll((nodes) => {
      for (const node of nodes.slice(1) as HTMLVideoElement[]) {
        node.pause();
        node.removeAttribute("src");
        node.load();
      }
    });
    await expectPlays(page, '[data-testid="ranking-clip"]');
    expect206(page, media.statuses, "[data-testid=\"ranking-clip\"]");
    await page.locator('ol a[href^="/athlete/"]').first().click();
    await expect(page.getByRole("heading", { name: "Placements" })).toBeVisible();
    await page.getByTestId("athlete-watch").first().click();
    await expectPlays(page, "video");
    await shot(page, info, "surfer-07-athlete-video");
  });

  test("logout", async ({ page }) => {
    await signIn(page, surfer);
    await page.goto("/");
    await signOut(page);
    await page.goto("/my-waves");
    await expect(page).toHaveURL(/sign-in/);
  });
});
