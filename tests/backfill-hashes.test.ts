import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const auth = vi.hoisted(() => vi.fn());
const backfillMissingWaveHashes = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));

vi.mock("@/lib/recompute-hashes", () => ({
  backfillMissingWaveHashes,
  countMissingWaveHashes: vi.fn(),
}));

import { POST } from "@/app/api/admin/backfill-hashes/route";

const CRON = "cron-test-secret";
const TOKEN = "vercel_blob_rw_teststore_notasecret";

const saved = {
  cron: process.env.CRON_SECRET,
  token: process.env.BLOB_READ_WRITE_TOKEN,
  staging: process.env.STAGING_BLOB_READ_WRITE_TOKEN,
};

const summary = {
  beforeMissing: 2,
  afterMissing: 0,
  updated: 2,
  updatedIds: ["wave-a", "wave-b"],
  missingFileIds: [] as string[],
  failed: [] as { id: string; reason: string }[],
};

function post(path = "/api/admin/backfill-hashes", headers?: HeadersInit) {
  return POST(new Request(`http://localhost${path}`, { method: "POST", headers }));
}

describe("POST /api/admin/backfill-hashes", () => {
  beforeEach(() => {
    auth.mockReset();
    auth.mockResolvedValue(null);
    backfillMissingWaveHashes.mockReset();
    backfillMissingWaveHashes.mockResolvedValue(summary);
    process.env.CRON_SECRET = CRON;
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
  });

  afterEach(() => {
    if (saved.cron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved.cron;
    if (saved.token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = saved.token;
    if (saved.staging === undefined) delete process.env.STAGING_BLOB_READ_WRITE_TOKEN;
    else process.env.STAGING_BLOB_READ_WRITE_TOKEN = saved.staging;
  });

  it("returns 401 when unauthenticated", async () => {
    const response = await post();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, reason: "unauthorized" });
    expect(backfillMissingWaveHashes).not.toHaveBeenCalled();
  });

  it("returns 403 when signed in without the desk role", async () => {
    auth.mockResolvedValue({ user: { id: "athlete-1", role: "ATHLETE" } });
    const response = await post();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, reason: "forbidden" });
    expect(backfillMissingWaveHashes).not.toHaveBeenCalled();
  });

  it("fails closed when CRON_SECRET is unset", async () => {
    delete process.env.CRON_SECRET;
    const response = await post("/api/admin/backfill-hashes", { authorization: `Bearer ${CRON}` });
    expect(response.status).toBe(401);
    expect(backfillMissingWaveHashes).not.toHaveBeenCalled();
  });

  it("returns 401 for a wrong bearer", async () => {
    const response = await post("/api/admin/backfill-hashes", { authorization: "Bearer other" });
    expect(response.status).toBe(401);
    expect(backfillMissingWaveHashes).not.toHaveBeenCalled();
  });

  it("runs for an admin session and returns the summary without secrets", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    const response = await post();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual(summary);
    const text = JSON.stringify(body);
    expect(text).not.toContain(CRON);
    expect(text).not.toContain(TOKEN);
    expect(text).not.toMatch(/postgres(ql)?:\/\//i);
    expect(backfillMissingWaveHashes).toHaveBeenCalledWith(undefined);
  });

  it("runs for Authorization Bearer CRON_SECRET", async () => {
    const response = await post("/api/admin/backfill-hashes", { authorization: `Bearer ${CRON}` });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(summary);
    expect(backfillMissingWaveHashes).toHaveBeenCalledWith(undefined);
  });

  it("passes a positive ?limit=N through to the helper", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    await post("/api/admin/backfill-hashes?limit=3");
    expect(backfillMissingWaveHashes).toHaveBeenCalledWith({ limit: 3 });
  });

  it("is idempotent: a second authorized call reports nothing left to update", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    backfillMissingWaveHashes
      .mockResolvedValueOnce(summary)
      .mockResolvedValueOnce({
        beforeMissing: 0,
        afterMissing: 0,
        updated: 0,
        updatedIds: [],
        missingFileIds: [],
        failed: [],
      });
    const first = await (await post()).json();
    const second = await (await post()).json();
    expect(first.updated).toBe(2);
    expect(second).toEqual({
      beforeMissing: 0,
      afterMissing: 0,
      updated: 0,
      updatedIds: [],
      missingFileIds: [],
      failed: [],
    });
  });

  it("keeps the route on nodejs with a 300s budget and never logs a token", () => {
    const source = readFileSync("app/api/admin/backfill-hashes/route.ts", "utf8");
    expect(source).toContain('export const runtime = "nodejs"');
    expect(source).toContain("export const maxDuration = 300");
    expect(source).not.toMatch(/console\.(log|info|debug|error|warn)/);
    expect(source).not.toMatch(/BLOB_READ_WRITE_TOKEN|STAGING_BLOB_READ_WRITE_TOKEN|DATABASE_URL/);
  });
});

describe("desk review backfill control", () => {
  it("shows the missing-hash count and uses the same admin action gate", () => {
    const page = readFileSync("app/admin/review/page.tsx", "utf8");
    const action = readFileSync("app/actions/review.ts", "utf8");
    expect(page).toContain("countMissingWaveHashes");
    expect(page).toContain('data-testid="missing-hashes"');
    expect(page).toContain("missingHashes > 0");
    expect(page).toContain("RecomputeHashesButton");
    expect(readFileSync("components/RecomputeHashesButton.tsx", "utf8")).toContain("backfillMissingHashes");
    expect(readFileSync("components/RecomputeHashesButton.tsx", "utf8")).toContain("/api/admin/backfill-hashes?limit=1");
    expect(action).toContain("export async function backfillMissingHashes");
    expect(action).toContain("requireAdmin()");
    expect(page).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
    expect(action).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
  });
});
