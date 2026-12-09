import { expect, test, type Page } from "@playwright/test";
import { newSurfer, signIn, signOut, signUp } from "./helpers";

/**
 * Subrankings action page (Kai 09/12 13:15). Staging only, synthetic accounts created through the normal
 * sign-up UI (no seed). Tags are read from the page's own suggestions, never hardcoded.
 * Trace and video stay off (config).
 */
const SHOTS = process.env.GSR_SUBRANKINGS_SHOTS ?? "";

async function openSubrankings(page: Page) {
  await page.goto("/hashboards");
  await expect(page.locator('[data-testid="subranking-search"]')).toBeVisible();
}

/** Existing sub-rankings offered by the autocomplete when the field is focused empty. */
async function availableTags(page: Page): Promise<string[]> {
  const input = page.locator('[data-testid="subranking-search"]');
  await input.click();
  await input.fill("");
  const options = page.locator('[data-testid^="subranking-suggestion-"]');
  await expect(options.first()).toBeVisible();
  const ids = await options.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid") ?? ""));
  await page.keyboard.press("Escape");
  return ids.map((id) => id.replace("subranking-suggestion-", ""));
}

async function addTag(page: Page, tag: string) {
  const input = page.locator('[data-testid="subranking-search"]');
  await input.click();
  await input.fill("");
  await input.pressSequentially(tag.slice(0, Math.max(3, tag.length - 1)), { delay: 30 });
  await page.locator(`[data-testid="subranking-suggestion-${tag}"]`).click();
  await expect(page.locator(`[data-testid="subranking-pick-${tag}"]`)).toBeVisible();
}

async function pickedTags(page: Page): Promise<string[]> {
  return page
    .locator('[data-testid^="subranking-pick-"]')
    .evaluateAll((nodes) => nodes.map((n) => (n.getAttribute("data-testid") ?? "").replace("subranking-pick-", "")));
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

test.describe("Subrankings picks", () => {
  test("existing content stays, popular shows with counts, explanation is last", async ({ page }, info) => {
    await openSubrankings(page);
    await expect(page.locator('[data-testid="subranking-popular"]')).toBeVisible();
    await expect(page.locator('[data-testid="subranking-popular-count"]').first()).toContainText(/\d+ participants?/);
    await expect(page.locator('[data-testid="subranking-all"]')).toBeVisible();
    const order = await page.evaluate(() =>
      ["subranking-search", "subranking-all", "subranking-explainer"].map(
        (id) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect().top ?? -1,
      ),
    );
    expect(order[0]).toBeLessThan(order[1]!);
    expect(order[1]).toBeLessThan(order[2]!);
    await shot(page, `${info.project.name}-visitor-popular`);
    const first = (await page.locator('[data-testid^="subranking-popular-add-"]').first().getAttribute("data-testid"))!.replace("subranking-popular-add-", "");
    await page.locator(`[data-testid="subranking-popular-add-${first}"]`).click();
    await expect(page.locator(`[data-testid="subranking-pick-${first}"]`)).toBeVisible();
    await expect(page.locator('[data-testid="subranking-popular"]')).toHaveCount(0);
    await page.evaluate(() => window.localStorage.removeItem("gsr.subranking-picks.v1"));
  });

  test("visitor: picks stay in localStorage after a reload", async ({ page }) => {
    await openSubrankings(page);
    await expect(page.locator('[data-testid="subranking-empty"]')).toBeVisible();
    const tags = await availableTags(page);
    expect(tags.length).toBeGreaterThanOrEqual(2);
    const [a, b] = [tags[0]!, tags[1]!];
    await addTag(page, a);
    await addTag(page, b);
    expect(await pickedTags(page)).toEqual([a, b]);
    await page.reload();
    await expect(page.locator(`[data-testid="subranking-pick-${b}"]`)).toBeVisible();
    expect(await pickedTags(page)).toEqual([a, b]);
    const stored = await page.evaluate(() => window.localStorage.getItem("gsr.subranking-picks.v1"));
    expect(JSON.parse(stored ?? "[]")).toEqual([a, b]);
  });

  test("signed in: add 2, reload, sign out and back in, both still there; visitor list merges on sign-in", async ({ page }, info) => {
    const surfer = newSurfer("surfer", info.project.name);
    await signUp(page, surfer);
    await openSubrankings(page);
    const tags = await availableTags(page);
    expect(tags.length).toBeGreaterThanOrEqual(3);
    const [a, b, c] = [tags[0]!, tags[1]!, tags[2]!];
    await addTag(page, a);
    await addTag(page, b);
    expect(await pickedTags(page)).toEqual([a, b]);

    await page.reload();
    await expect(page.locator(`[data-testid="subranking-pick-${b}"]`)).toBeVisible();
    expect(await pickedTags(page)).toEqual([a, b]);

    await signOut(page);
    await openSubrankings(page);
    // Signed out: the account list is not shown; the browser list is empty.
    expect(await pickedTags(page)).toEqual([]);
    // Visitor adds one more, then signs in: it joins the account on the right.
    await addTag(page, c);

    await signIn(page, surfer);
    await openSubrankings(page);
    await expect(page.locator(`[data-testid="subranking-pick-${c}"]`)).toBeVisible();
    expect(await pickedTags(page)).toEqual([a, b, c]);
    const stored = await page.evaluate(() => window.localStorage.getItem("gsr.subranking-picks.v1"));
    expect(stored).toBeNull();

    await page.reload();
    await expect(page.locator(`[data-testid="subranking-pick-${c}"]`)).toBeVisible();
    expect(await pickedTags(page)).toEqual([a, b, c]);

    // Remove with the X.
    await page.locator(`[data-testid="subranking-remove-${c}"]`).click();
    await expect(page.locator(`[data-testid="subranking-pick-${c}"]`)).toHaveCount(0);
    await page.reload();
    await expect(page.locator(`[data-testid="subranking-pick-${b}"]`)).toBeVisible();
    expect(await pickedTags(page)).toEqual([a, b]);
  });

  test("6+ columns: the strip scrolls horizontally with shift+wheel and with click-and-drag", async ({ page }, info) => {
    await openSubrankings(page);
    const tags = await availableTags(page);
    test.skip(tags.length < 6, "staging has fewer than 6 sub-rankings");
    for (const tag of tags.slice(0, 6)) await addTag(page, tag);
    expect((await pickedTags(page)).length).toBe(6);

    const strip = page.locator('[data-testid="subranking-strip"]');
    const size = await strip.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }));
    expect(size.sw).toBeGreaterThan(size.cw);
    expect(size.sh).toBeLessThanOrEqual(size.ch + 1);

    const box = (await strip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 30);
    await page.keyboard.down("Shift");
    await page.mouse.wheel(0, 600);
    await page.keyboard.up("Shift");
    await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    const afterWheel = await strip.evaluate((el) => el.scrollLeft);

    // Drag from a non-interactive spot (the strip padding at the bottom).
    const y = box.y + box.height - 6;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, y, { steps: 8 });
    await page.mouse.move(box.x + box.width * 0.3, y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(afterWheel);

    await strip.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await shot(page, `${info.project.name}-scrolled-right`);
    expect((await pickedTags(page)).length).toBe(6);
  });
});
