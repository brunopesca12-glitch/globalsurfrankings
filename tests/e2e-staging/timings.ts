import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { ARTIFACTS } from "./helpers";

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
