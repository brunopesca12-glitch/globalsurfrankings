import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { ARTIFACTS, appendTiming } from "./helpers";

/** Appends one timing row to ARTIFACTS/timings.jsonl (no headers, no credentials). */
export function recordTiming(info: TestInfo, label: string, ms: number, extra: Record<string, unknown> = {}): void {
  mkdirSync(ARTIFACTS, { recursive: true });
  appendFileSync(
    path.join(ARTIFACTS, "timings.jsonl"),
    `${JSON.stringify({ at: new Date().toISOString(), project: info.project.name, test: info.title, label, ms: Math.round(ms), ...extra })}\n`,
  );
}

export async function timedGoto(page: Page, info: TestInfo, url: string): Promise<void> {
  const t = Date.now();
  const res = await page.goto(url);
  recordTiming(info, `goto ${url}`, Date.now() - t, { status: res?.status() ?? null });
}

/**
 * Time from navigation start to the first moving frame of the page's video (loadeddata + currentTime
 * growth after an automatic muted play). Written as kind "time-to-first-frame-page".
 */
export async function timeToFirstFrame(page: Page, info: TestInfo, selector: string, label: string): Promise<number | null> {
  const ms = await Promise.race([
    page
    .evaluate(async (sel) => {
      const start = performance.now();
      const deadline = start + 90_000;
      while (performance.now() < deadline) {
        const v = document.querySelector<HTMLVideoElement>(sel);
        if (v) {
          v.muted = true;
          void v.play().catch(() => undefined);
          if (v.readyState >= 2 && v.currentTime > 0) return performance.now() - start;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return null;
    }, selector)
    .catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 95_000)),
  ]);
  appendTiming({ kind: "time-to-first-frame-page", label, ms: ms === null ? null : Math.round(ms), page: new URL(page.url()).pathname, project: info.project.name });
  return ms;
}

