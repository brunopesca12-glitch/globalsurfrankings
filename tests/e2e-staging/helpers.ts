import { execFileSync } from "node:child_process";
import ffmpegStatic from "ffmpeg-static";
import { request as httpsRequest } from "node:https";
import { randomInt } from "node:crypto";
import { tmpdir } from "node:os";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { expect, type Page, type TestInfo } from "@playwright/test";

/** Where screenshots and HTTP 206 evidence go (Kai: auditoria/2026-12-07-e2e-staging). */
export const ARTIFACTS = process.env.GSR_E2E_ARTIFACTS ?? path.resolve(__dirname, "../../.e2e-artifacts");
export const UPLOAD_FILE =
  process.env.GSR_E2E_UPLOAD_FILE ?? "/workspace/gsr-hub/auditoria/test-media/teste-413-38mb-1080p60.mp4";
/** MAX_UPLOAD_MB stays 64 (Kai). The suite refuses to upload anything larger. */
export const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;
/** Local dry-run against a server with no Blob store: media checks become presence checks. */
export const LOCAL_NO_BLOB = !!process.env.GSR_E2E_LOCAL_NO_BLOB;

/**
 * Staging must stream media with HTTP 206 (Range). WebKit only sends a Range header when it needs
 * one: on /media/entries (ranking rows, own wave) the iPhone fetches the whole file and gets 200,
 * while /judge/media does get 206. So the page's own media responses count first; otherwise the
 * media URL (from the page's media log) is asked for bytes=0-1023 by this Node process, whose
 * request is never written to Playwright's artifacts (page.request logs its headers on failure,
 * which exposed the gate credential in run G1 — since redacted).
 */
export async function expect206(page: Page, statuses: number[]): Promise<void> {
  if (LOCAL_NO_BLOB) return;
  if (statuses.includes(206)) return;
  let media: string | undefined;
  try {
    const lines = readFileSync(path.join(ARTIFACTS, "http-media.jsonl"), "utf8").trim().split("\n");
    for (const line of lines.reverse()) {
      const row = JSON.parse(line) as { path?: string };
      if (row.path && /^\/(judge\/)?media\//.test(row.path)) {
        media = row.path;
        break;
      }
    }
  } catch {
    // no media log yet
  }
  let probe: number | null = null;
  let contentRange: string | null = null;
  if (media) {
    try {
      const res = await fetch(new URL(media, page.url()).toString(), {
        headers: {
          range: "bytes=0-1023",
          authorization: `Basic ${Buffer.from(`${process.env.GSR_STAGING_GATE_USER ?? ""}:${process.env.GSR_STAGING_GATE_PASSWORD ?? ""}`).toString("base64")}`,
          cookie: await sessionCookie(page),
        },
        signal: AbortSignal.timeout(30_000),
      });
      probe = res.status;
      contentRange = res.headers.get("content-range");
      await res.body?.cancel().catch(() => undefined);
    } catch {
      probe = null;
    }
    appendTiming({ kind: "range-probe", status: probe, contentRange, media, page: new URL(page.url()).pathname });
  }
  expect(probe, `page media statuses ${JSON.stringify(statuses)}; Range probe of ${media ?? "no media URL"}`).toBe(206);
}

/** The browser context's cookies for the staging origin, as a Cookie header (never logged). */
async function sessionCookie(page: Page): Promise<string> {
  const cookies = await page.context().cookies(page.url()).catch(() => []);
  return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}


const NAMES = ["Caio Menezes", "Bruna Teixeira", "Otávio Rezende", "Marina Costa", "Igor Valadares", "Renata Sampaio"];

export type Surfer = { name: string; email: string; password: string };

export function newSurfer(role: "surfer" | "judge", project: string): Surfer {
  const stamp = `${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
  const name = NAMES[Math.floor(Math.random() * NAMES.length)]!;
  return {
    name,
    email: `e2e-${role}-${project.replace(/[^a-z0-9]/gi, "")}-${stamp}@staging.gsr.invalid`.toLowerCase(),
    password: `E2e-${randomBytes(12).toString("base64url")}`,
  };
}

export async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = path.join(ARTIFACTS, "screens");
  mkdirSync(dir, { recursive: true });
  // Bounded: a full-page screenshot can hang until the test timeout (run H1, chromium logout steps).
  await page.screenshot({ path: path.join(dir, `${info.project.name}-${name}.png`), fullPage: true, timeout: 20_000 }).catch(() => undefined);
}

/** Logs every media response (path without query, status, Content-Range). No request headers. */
export function recordMedia(page: Page, info: TestInfo, label: string): { statuses: number[] } {
  const seen = { statuses: [] as number[] };
  mkdirSync(ARTIFACTS, { recursive: true });
  page.on("response", (response) => {
    const url = new URL(response.url());
    // Only the site's media routes (/media/…, /judge/media/…), not /_next/static/media/ fonts.
    if (!/^\/(judge\/)?media\//.test(url.pathname)) return;
    if (/\.(woff2?|css|js)$/.test(url.pathname)) return;
    const headers = response.headers();
    seen.statuses.push(response.status());
    appendFileSync(
      path.join(ARTIFACTS, "http-media.jsonl"),
      `${JSON.stringify({
        at: new Date().toISOString(),
        project: info.project.name,
        step: label,
        path: url.pathname,
        status: response.status(),
        contentRange: headers["content-range"] ?? null,
        contentType: headers["content-type"] ?? null,
        contentLength: headers["content-length"] ?? null,
      })}\n`,
    );
  });
  return seen;
}

/** Plays a <video> muted and waits until time moves, which proves the bytes stream. */
export async function expectPlays(page: Page, selector: string): Promise<void> {
  const video = page.locator(selector).first();
  await expect(video).toBeVisible();
  if (LOCAL_NO_BLOB) return;
  const playAt = Date.now();
  await video.evaluate((node: HTMLVideoElement) => {
    node.muted = true;
    void node.play().catch(() => undefined);
  });
  await expect
    .poll(async () => video.evaluate((node: HTMLVideoElement) => node.currentTime), { timeout: 120_000 })
    .toBeGreaterThan(0.3);
  // Time from play() to the first moving frame, and the clip's media path (query stripped).
  const src = (await video.getAttribute("src")) ?? "";
  appendTiming({ kind: "time-to-first-frame", ms: Date.now() - playAt, page: new URL(page.url()).pathname, media: src.split("?")[0] });
}

export async function signUp(page: Page, surfer: Surfer, locale: "en" | "pt" = "en"): Promise<void> {
  await page.goto(locale === "pt" ? "/pt/sign-up" : "/sign-up");
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.locator('input[name="displayName"]').fill(surfer.name);
  await page.locator('input[name="email"]').fill(surfer.email);
  await page.locator('input[name="password"]').fill(surfer.password);
  await page.locator('input[name="birthDate"]').fill("1994-03-18");
  const sex = page.locator('select[name="sex"]');
  if (await sex.count()) await sex.selectOption("M");
  const country = page.locator('select[name="country"], input[name="country"]').first();
  if ((await country.evaluate((node) => node.tagName)) === "SELECT") await country.selectOption("BR");
  else await country.fill("BR");
  await page.locator('input[name="rules"]').check();
  await page.locator('input[name="terms"]').check();
  await page.locator('main form button[type="submit"]').last().click();
  await page.waitForURL((url) => !/\/sign-up/.test(url.pathname), { timeout: 120_000 });
}

export async function signIn(page: Page, surfer: Surfer): Promise<void> {
  const started = Date.now();
  await page.goto("/sign-in");
  const pageMs = Date.now() - started;
  const submitAt = Date.now();
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.locator('input[name="email"]').fill(surfer.email);
  await page.locator('input[name="password"]').fill(surfer.password);
  await page.locator('main form button[type="submit"]').first().click();
  await page.waitForURL((url) => !/\/sign-in/.test(url.pathname), { timeout: 120_000 });
  // Response times for the report: /sign-in load, and submit → landed (no credentials recorded).
  appendTiming({ kind: "sign-in", pageMs, submitMs: Date.now() - submitAt, landed: new URL(page.url()).pathname });
}

export function appendTiming(row: Record<string, unknown>): void {
  mkdirSync(ARTIFACTS, { recursive: true });
  appendFileSync(path.join(ARTIFACTS, "timings.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), ...row })}\n`);
}

/** Clicks a header control; on a phone it sits in the "Menu" sheet. */
export async function headerButton(page: Page, name: RegExp): Promise<void> {
  const visible = page.getByRole("button", { name }).filter({ visible: true });
  if (!(await visible.count())) {
    // The phone menu is a <details>/<summary aria-label="Menu">, not a button.
    await page.locator('summary[aria-label="Menu"]').filter({ visible: true }).first().click();
  }
  await page.getByRole("button", { name }).filter({ visible: true }).first().click();
}

/**
 * Logs out through the header "Sign out" (phone: inside the "Menu" sheet), then proves it on a
 * protected page (/my-waves must bounce to /sign-in). Every step is bounded; the signed-out state
 * is read from /api/auth/session in this process, not from header links (run H1: two chromium
 * logout steps hit the 6-min test timeout on a page that already showed "Log in").
 */
export async function signOut(page: Page): Promise<void> {
  await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => undefined);
  if (!(await sessionActive(page))) return assertSignedOut(page);
  const out = page.getByRole("button", { name: /^(Sign out|Sair)$/ }).filter({ visible: true });
  // Runs M2/N1 and the 07/12 21:5x probes: on /ranking the click fires POST /api/auth/signout (200)
  // yet the session cookie is sometimes still valid afterwards; a second or third click clears it.
  // Click up to 3 times, each followed by a bounded wait on the session, and record how many it took.
  let active = true;
  let attempts = 0;
  while (active && attempts < 3) {
    attempts += 1;
    if (!(await out.count())) {
      const menu = page.locator('summary[aria-label="Menu"]').filter({ visible: true }).first();
      if (await menu.count()) await menu.click({ timeout: 10_000 }).catch(() => undefined);
    }
    await out.first().click({ timeout: 15_000 }).catch((error: unknown) => {
      appendTiming({ kind: "sign-out-click-failed", attempt: attempts, error: String(error).split("\n")[0].slice(0, 200) });
    });
    const deadline = Date.now() + 12_000;
    active = await sessionActive(page);
    while (Date.now() < deadline && active) {
      await page.waitForTimeout(1_000);
      active = await sessionActive(page);
    }
    if (active) await page.waitForLoadState("load", { timeout: 15_000 }).catch(() => undefined);
  }
  appendTiming({ kind: "sign-out", attempts, sessionStillActive: active, page: new URL(page.url()).pathname });
  await assertSignedOut(page);
}

function nodeGet(url: string, opts: { headers: Record<string, string> }): Promise<{ ok: boolean; status: number; json(): Promise<unknown> }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = httpsRequest({ hostname: u.hostname, path: u.pathname + u.search, method: "GET", headers: opts.headers, timeout: 20_000 }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const status = res.statusCode ?? 0;
        resolve({ ok: status >= 200 && status < 300, status, json: async () => { try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return null; } } });
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

async function sessionActive(page: Page): Promise<boolean> {
  try {
    // node:https, not global fetch: inside a Playwright test `fetch` is Playwright's wrapper and
    // returns something that is not a Response (probe 07/12 21:50: "r.status is not a function"),
    // which made every check say "still signed in" and let only the /my-waves proof decide.
    const res = await nodeGet(new URL("/api/auth/session", page.url()).toString(), {
      headers: {
        authorization: `Basic ${Buffer.from(`${process.env.GSR_STAGING_GATE_USER ?? ""}:${process.env.GSR_STAGING_GATE_PASSWORD ?? ""}`).toString("base64")}`,
        cookie: await sessionCookie(page),
      },
    });
    if (!res.ok) return true;
    const body = (await res.json().catch(() => null)) as { user?: unknown } | null;
    return Boolean(body && body.user);
  } catch {
    return true;
  }
}

async function assertSignedOut(page: Page): Promise<void> {
  // domcontentloaded: the redirect to /sign-in is what matters, not the media on the page
  // (run I1: waiting for "load" on /my-waves timed out after 60 s).
  await page.goto("/my-waves", { timeout: 60_000, waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/sign-in/, { timeout: 30_000 });
}

/** Reads "N of 8 waiting" / "N de 8 aguardando" on the ballot. */
export async function waitingCount(page: Page): Promise<number> {
  const text = (await page.getByTestId("judge-waiting").textContent()) ?? "";
  const match = text.match(/(\d+)\s+(?:of|de)\s+8/);
  expect(match, `counter text: ${text}`).not.toBeNull();
  return Number(match![1]);
}

/** Watches the drawn wave and places it; waits for the app's watch gate. */
export async function sealFirstBallot(page: Page): Promise<void> {
  const incoming = page.locator('video[src*="/judge/media/"][src$="/drawn"]').first();
  await incoming.scrollIntoViewIfNeeded();
  await incoming.evaluate((node: HTMLVideoElement) => {
    node.muted = true;
    void node.play().catch(() => undefined);
  });
  const place = page
    .getByRole("button", { name: /Place this wave first|Place above this wave|Coloque esta onda em primeiro|Coloque acima desta onda/ })
    .first();
  await place.click();
  // Neighbour clips (if any) must be watched too.
  for (const clip of await page.locator("form video").all()) {
    await clip.evaluate((node: HTMLVideoElement) => {
      node.muted = true;
      void node.play().catch(() => undefined);
    });
  }
  const sealedSrc = await incoming.getAttribute("src");
  const confirm = page.locator('form[aria-busy] button[type="submit"]').first();
  await expect(confirm).toBeEnabled({ timeout: 180_000 });
  await confirm.click();
  // Wait until the seal has really landed: the incoming clip changes (or the desk empties).
  // Navigating away before that can cancel the server action (run 1, 07/12: webkit never sealed,
  // chromium re-read the counter before the seal committed).
  const failure = page.locator('form[aria-busy] [role="alert"]').filter({ hasText: /\S/ });
  await expect
    .poll(
      async () => {
        if (await failure.count()) return `alert: ${(await failure.first().innerText()).trim()}`;
        const now = page.locator('video[src*="/judge/media/"][src$="/drawn"]').first();
        if (!(await now.count())) return "moved";
        return (await now.getAttribute("src")) !== sealedSrc ? "moved" : "pending";
      },
      { timeout: 90_000, intervals: [500, 1_000, 2_000] },
    )
    .toBe("moved");
}

/**
 * Bruno's own footage (master B17, folder Surfe2026; staging-only use, see clips-bruno/PROVENIENCIA.md),
 * re-encoded small: 1280x720, 9.3 s, ~1.8 MB, no audio, no capture metadata.
 */
export const REAL_CLIP_FIXTURE = path.resolve(__dirname, "fixtures/bruno-b17-wave.mp4");

/** Length of the committed fixture, seconds (ffprobe: 9.276). Trim start + output length stay inside it. */
const FIXTURE_SECONDS = 9.27;

/**
 * ffmpeg arguments for one upload clip: the committed real clip, shown as filmed.
 * Bruno 16/12: a wave is never mirrored or turned on any screen, envelope or download,
 * including these staging uploads (they land in real testers' ballots).
 * A random crop (55-92 % of each side, random position), a random trim start and a random
 * output length (4.0-9.2 s), fitted to 1280x720, plus a small brightness and grain change.
 * The app refuses exact and near duplicates (lib/duplicates.ts, perceptual dHash of sampled
 * frames), so a fixed file only works once per staging database. Crop, trim and grain vary
 * per run, so the picture differs from the master and from earlier runs. Before, this
 * generated a synthetic "life" noise clip, which polluted staging with noise.
 * Exported for the unit test.
 */
export function realClipVariantArgs(out: string, rand: () => number = Math.random): string[] {
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const cropW = between(0.55, 0.92);
  const cropH = between(0.55, 0.92);
  const posX = rand();
  const posY = rand();
  const length = between(4.0, 9.2);
  const offset = between(0, Math.max(0, FIXTURE_SECONDS - length - 0.05));
  const brightness = between(-0.06, 0.06);
  const grain = Math.round(between(6, 14));
  const vf = [
    `crop=iw*${cropW.toFixed(3)}:ih*${cropH.toFixed(3)}:(iw-ow)*${posX.toFixed(3)}:(ih-oh)*${posY.toFixed(3)}`,
    "scale=1280:720",
    `eq=brightness=${brightness.toFixed(3)}`,
    `noise=alls=${grain}:allf=t`,
  ].join(",");
  return [
    "-hide_banner", "-loglevel", "error", "-y",
    "-ss", offset.toFixed(2), "-i", REAL_CLIP_FIXTURE,
    "-t", length.toFixed(2), "-vf", vf,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
    "-an", "-movflags", "+faststart", out,
  ];
}

/**
 * A fresh, unique clip of real surf footage for each upload (a cropped, trimmed and lightly
 * graded copy of the committed real clip). GSR_E2E_UPLOAD_FILE still wins when set.
 */
export function uploadFileFor(project: string): string {
  if (process.env.GSR_E2E_UPLOAD_FILE) return process.env.GSR_E2E_UPLOAD_FILE;
  const seed = randomInt(1, 2 ** 31 - 1);
  const out = path.join(tmpdir(), `gsr-e2e-upload-${project.replace(/[^a-z0-9]/gi, "")}-${seed}.mp4`);
  // CI runners have no system ffmpeg; ffmpeg-static ships the binary the app itself uses.
  const ffmpeg = process.env.FFMPEG_PATH || (typeof ffmpegStatic === "string" && ffmpegStatic ? ffmpegStatic : "ffmpeg");
  execFileSync(ffmpeg, realClipVariantArgs(out), { stdio: "ignore" });
  return out;
}
