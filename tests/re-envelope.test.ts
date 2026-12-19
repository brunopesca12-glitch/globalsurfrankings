import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const auth = vi.hoisted(() => vi.fn());
const reEnvelopeBatch = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/re-envelope", async () => {
  const actual = await vi.importActual<typeof import("@/lib/re-envelope")>("@/lib/re-envelope");
  return { ...actual, reEnvelopeBatch };
});

import { POST } from "@/app/api/admin/re-envelope/route";
import { alreadyReEnveloped, parseReEnvelopeLimit, REENVELOPE_MARK } from "@/lib/re-envelope";

const CRON = "cron-test-secret";

const saved = { cron: process.env.CRON_SECRET };

const summary = {
  processed: ["wave-a"],
  envelopedPaths: { "wave-a": "enveloped/wave-a-bestwave-xyz.mp4" },
  remaining: 31,
  remainingIds: ["wave-b"],
  failed: [] as { id: string; reason: string }[],
};

function post(path = "/api/admin/re-envelope", headers?: HeadersInit, body?: unknown) {
  return POST(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

describe("POST /api/admin/re-envelope", () => {
  beforeEach(() => {
    auth.mockReset();
    auth.mockResolvedValue(null);
    reEnvelopeBatch.mockReset();
    reEnvelopeBatch.mockResolvedValue(summary);
    process.env.CRON_SECRET = CRON;
  });

  afterEach(() => {
    if (saved.cron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved.cron;
  });

  it("returns 401 when unauthenticated", async () => {
    const response = await post();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, reason: "unauthorized" });
    expect(reEnvelopeBatch).not.toHaveBeenCalled();
  });

  it("returns 403 when signed in without the desk role", async () => {
    auth.mockResolvedValue({ user: { id: "athlete-1", role: "ATHLETE" } });
    const response = await post();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, reason: "forbidden" });
    expect(reEnvelopeBatch).not.toHaveBeenCalled();
  });

  it("runs for an admin session", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN" } });
    const response = await post("/api/admin/re-envelope", undefined, { limit: 5 });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, remaining: 31, processed: ["wave-a"] });
    expect(reEnvelopeBatch).toHaveBeenCalledWith({ limit: 5, entryIds: undefined, force: false });
  });

  it("runs for Authorization Bearer CRON_SECRET", async () => {
    const response = await post("/api/admin/re-envelope", { authorization: `Bearer ${CRON}` }, { limit: 5, force: true });
    expect(response.status).toBe(200);
    expect(reEnvelopeBatch).toHaveBeenCalledWith({ limit: 5, entryIds: undefined, force: true });
  });

  it("fails closed when CRON_SECRET is unset", async () => {
    delete process.env.CRON_SECRET;
    const response = await post("/api/admin/re-envelope", { authorization: `Bearer ${CRON}` });
    expect(response.status).toBe(401);
    expect(reEnvelopeBatch).not.toHaveBeenCalled();
  });

  it("keeps a 300s nodejs budget and reads the original upload", () => {
    const route = readFileSync("app/api/admin/re-envelope/route.ts", "utf8");
    const helper = readFileSync("lib/re-envelope.ts", "utf8");
    expect(route).toContain('export const runtime = "nodejs"');
    expect(route).toContain("export const maxDuration = 300");
    expect(helper).toContain("blobPath");
    expect(helper).toContain("renderEnvelope");
    expect(helper).not.toMatch(/hflip|vflip|transpose/);
    expect(parseReEnvelopeLimit(undefined)).toBe(5);
    expect(alreadyReEnveloped(`enveloped/wave${REENVELOPE_MARK}-abc.mp4`)).toBe(true);
  });
});

describe("desk re-envelope control", () => {
  it("shows the stale-envelope count and uses the admin action gate", () => {
    const page = readFileSync("app/admin/review/page.tsx", "utf8");
    const action = readFileSync("app/actions/review.ts", "utf8");
    expect(page).toContain("countEnvelopesNeedingRefresh");
    expect(page).toContain('data-testid="stale-envelopes"');
    expect(page).toContain("reEnvelopeNextBatch");
    expect(action).toContain("export async function reEnvelopeNextBatch");
    expect(action).toContain("requireAdmin()");
    expect(page).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
  });
});
