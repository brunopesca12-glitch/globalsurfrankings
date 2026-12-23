import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const auth = vi.hoisted(() => vi.fn());
const reEnvelopeBatch = vi.hoisted(() => vi.fn());
const prisma = vi.hoisted(() => ({
  entry: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  entryMedia: {
    update: vi.fn(),
    findMany: vi.fn(),
  },
}));
const blobGet = vi.hoisted(() => vi.fn());
const blobPut = vi.hoisted(() => vi.fn());
const blobDel = vi.hoisted(() => vi.fn());
const renderEnvelope = vi.hoisted(() => vi.fn());
const blobReadWriteToken = vi.hoisted(() => vi.fn(() => "blob-test-token"));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ prisma }));
vi.mock("@vercel/blob", () => ({ get: blobGet, put: blobPut, del: blobDel }));
vi.mock("@/lib/blob-token", () => ({ blobReadWriteToken }));
vi.mock("@/lib/envelope-render", () => ({ renderEnvelope }));
vi.mock("@/lib/re-envelope", async () => {
  const actual = await vi.importActual<typeof import("@/lib/re-envelope")>("@/lib/re-envelope");
  return { ...actual, reEnvelopeBatch };
});

import { POST } from "@/app/api/admin/re-envelope/route";
import {
  alreadyReEnveloped,
  isReEnvelopeCandidate,
  parseReEnvelopeLimit,
  reEnvelopeEligibilityWhere,
  REENVELOPE_ELIGIBLE_STATUSES,
  REENVELOPE_MARK,
} from "@/lib/re-envelope";

const CRON = "cron-test-secret";

const saved = { cron: process.env.CRON_SECRET };

const summary = {
  processed: ["wave-a"],
  envelopedPaths: { "wave-a": "enveloped/wave-a-read15-xyz.mp4" },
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
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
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
    expect(helper).toContain("PENDING_REVIEW");
    expect(helper).toContain("reEnvelopeEligibilityWhere");
    expect(helper).not.toMatch(/hflip|vflip|transpose/);
    expect(helper).not.toMatch(/prisma\.entry\.update/);
    expect(parseReEnvelopeLimit(undefined)).toBe(5);
    expect(alreadyReEnveloped(`enveloped/wave${REENVELOPE_MARK}-abc.mp4`)).toBe(true);
  });
});

describe("desk re-envelope control", () => {
  it("shows the stale-envelope count and uses the admin action gate", () => {
    const page = readFileSync("app/admin/review/page.tsx", "utf8");
    const action = readFileSync("app/actions/review.ts", "utf8");
    const helper = readFileSync("lib/re-envelope.ts", "utf8");
    expect(page).toContain("countEnvelopesNeedingRefresh");
    expect(page).toContain('data-testid="stale-envelopes"');
    expect(page).toContain("reEnvelopeNextBatch");
    expect(action).toContain("export async function reEnvelopeNextBatch");
    expect(action).toContain("requireAdmin()");
    expect(action).toContain("reEnvelopeBatch({ limit: 5 })");
    expect(helper).toContain("export async function countEnvelopesNeedingRefresh");
    expect(helper).toContain("loadReEnvelopeCandidates");
    expect(page).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
  });
});

type StoredWave = {
  id: string;
  reviewStatus: string;
  category: string;
  sex: string;
  spot: string | null;
  isoYear: number;
  isoWeek: number;
  theme: { slug: string; name: string };
  season: { vintage: number; startsOn: Date };
  athlete: { displayName: string };
  media: { envelopedPath: string | null; blobPath: string | null; bytes: Uint8Array | null } | null;
};

function wave(partial: Partial<StoredWave> & Pick<StoredWave, "id" | "reviewStatus">): StoredWave {
  return {
    category: "OPEN",
    sex: "M",
    spot: "Pool",
    isoYear: 2026,
    isoWeek: 51,
    theme: { slug: "pool-tube", name: "Pool Ride" },
    season: { vintage: 2026, startsOn: new Date("2026-01-05T00:00:00.000Z") },
    athlete: { displayName: "Test Surfer" },
    media: {
      envelopedPath: `enveloped/${partial.id}.mp4`,
      blobPath: `entries/${partial.id}.mp4`,
      bytes: null,
    },
    ...partial,
  };
}

function matchesEligibility(row: StoredWave, where: ReturnType<typeof reEnvelopeEligibilityWhere>): boolean {
  const statuses = (where.reviewStatus as { in?: string[] } | undefined)?.in;
  if (statuses && !statuses.includes(row.reviewStatus)) return false;
  const ids = (where.id as { in?: string[] } | undefined)?.in;
  if (ids && !ids.includes(row.id)) return false;
  const media = row.media;
  if (!media) return false;
  if (!media.envelopedPath?.startsWith("enveloped/")) return false;
  return Boolean(media.blobPath) || media.bytes != null;
}

describe("re-envelope eligibility", () => {
  it("accepts CLEAR and PENDING_REVIEW waves that already have an envelope and an original", () => {
    expect(REENVELOPE_ELIGIBLE_STATUSES).toEqual(["CLEAR", "PENDING_REVIEW"]);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "CLEAR",
        media: { envelopedPath: "enveloped/clear.mp4", blobPath: "entries/clear.mp4", bytes: null },
      }),
    ).toBe(true);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "PENDING_REVIEW",
        media: { envelopedPath: "enveloped/pending.mp4", blobPath: "entries/pending.mp4", bytes: null },
      }),
    ).toBe(true);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "PENDING_REVIEW",
        media: { envelopedPath: "enveloped/legacy.mp4", blobPath: null, bytes: Uint8Array.from([1, 2, 3]) },
      }),
    ).toBe(true);
  });

  it("excludes other statuses and waves without an envelopedPath, matching the counter filter", () => {
    const original = { envelopedPath: "enveloped/wave.mp4", blobPath: "entries/wave.mp4", bytes: null };
    expect(isReEnvelopeCandidate({ reviewStatus: "REJECTED", media: original })).toBe(false);
    expect(isReEnvelopeCandidate({ reviewStatus: "FLAGGED", media: original })).toBe(false);
    expect(isReEnvelopeCandidate({ reviewStatus: "REMOVED", media: original })).toBe(false);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "CLEAR",
        media: { envelopedPath: null, blobPath: "entries/wave.mp4", bytes: null },
      }),
    ).toBe(false);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "PENDING_REVIEW",
        media: { envelopedPath: "rendering:1", blobPath: "entries/wave.mp4", bytes: null },
      }),
    ).toBe(false);
    expect(
      isReEnvelopeCandidate({
        reviewStatus: "CLEAR",
        media: { envelopedPath: "enveloped/wave.mp4", blobPath: null, bytes: null },
      }),
    ).toBe(false);

    const where = reEnvelopeEligibilityWhere();
    expect(where).toEqual({
      reviewStatus: { in: ["CLEAR", "PENDING_REVIEW"] },
      media: {
        is: {
          envelopedPath: { startsWith: "enveloped/" },
          OR: [{ blobPath: { not: null } }, { bytes: { not: null } }],
        },
      },
    });
    expect(reEnvelopeEligibilityWhere(["wave-a"])).toMatchObject({ id: { in: ["wave-a"] } });
  });
});

describe("reEnvelopeBatch worker", () => {
  const store = new Map<string, StoredWave>();

  beforeEach(async () => {
    store.clear();
    prisma.entry.findMany.mockReset();
    prisma.entry.findUnique.mockReset();
    prisma.entry.update.mockReset();
    prisma.entry.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => store.get(where.id) ?? null);
    prisma.entryMedia.update.mockReset();
    prisma.entryMedia.findMany.mockReset();
    blobGet.mockReset();
    blobPut.mockReset();
    blobDel.mockReset();
    renderEnvelope.mockReset();
    blobReadWriteToken.mockReset();
    blobReadWriteToken.mockReturnValue("blob-test-token");

    prisma.entry.findMany.mockImplementation(async ({ where }: { where: ReturnType<typeof reEnvelopeEligibilityWhere> }) => {
      return [...store.values()].filter((row) => matchesEligibility(row, where)).sort((a, b) => a.id.localeCompare(b.id));
    });
    prisma.entryMedia.update.mockImplementation(async ({ where, data }: { where: { entryId: string }; data: { envelopedPath: string } }) => {
      const row = store.get(where.entryId);
      if (row?.media) row.media.envelopedPath = data.envelopedPath;
      return row?.media ?? null;
    });
    blobGet.mockImplementation(async () => ({
      statusCode: 200,
      stream: new Response(Uint8Array.from([1, 2, 3, 4])).body,
    }));
    blobPut.mockImplementation(async (pathname: string) => ({
      pathname: pathname.replace(/\.mp4$/, "-xyz.mp4"),
    }));
    blobDel.mockResolvedValue(undefined);
    renderEnvelope.mockResolvedValue({
      bytes: Uint8Array.from([9, 9, 9, 9]),
      probe: { duration: 1, fps: 30, hasAudio: false },
      ms: 1,
    });
  });

  async function actualWorker() {
    return vi.importActual<typeof import("@/lib/re-envelope")>("@/lib/re-envelope");
  }

  it("refuses to rewrite a stored envelope, including with force", async () => {
    store.set("clear-1", wave({ id: "clear-1", reviewStatus: "CLEAR" }));
    store.set("pending-1", wave({ id: "pending-1", reviewStatus: "PENDING_REVIEW" }));
    store.set("cmx9a0buk001ymk7htmrs4tz5", wave({ id: "cmx9a0buk001ymk7htmrs4tz5", reviewStatus: "CLEAR" }));
    store.set("pending-bare", wave({ id: "pending-bare", reviewStatus: "PENDING_REVIEW", media: { envelopedPath: null, blobPath: "entries/pending-bare.mp4", bytes: null } }));
    store.set("rejected-1", wave({ id: "rejected-1", reviewStatus: "REJECTED" }));

    const { reEnvelopeBatch: run, countEnvelopesNeedingRefresh } = await actualWorker();
    const result = await run({ limit: 5, force: true, entryIds: ["cmx9a0buk001ymk7htmrs4tz5", "clear-1", "pending-1"] });

    expect(result.processed).toEqual([]);
    expect(result.failed).toEqual([]);
    expect(result.remaining).toBe(0);
    expect(await countEnvelopesNeedingRefresh()).toBe(0);
    expect(store.get("pending-1")?.media?.envelopedPath).toBe("enveloped/pending-1.mp4");
    expect(store.get("clear-1")?.media?.envelopedPath).toBe("enveloped/clear-1.mp4");
    expect(store.get("cmx9a0buk001ymk7htmrs4tz5")?.media?.envelopedPath).toBe("enveloped/cmx9a0buk001ymk7htmrs4tz5.mp4");
    expect(store.get("pending-bare")?.media?.envelopedPath).toBeNull();
    expect(store.get("rejected-1")?.media?.envelopedPath).toBe("enveloped/rejected-1.mp4");
    expect(renderEnvelope).not.toHaveBeenCalled();
    expect(prisma.entryMedia.update).not.toHaveBeenCalled();
  });

  it("never modifies reviewStatus for pending or clear waves", async () => {
    store.set("clear-1", wave({ id: "clear-1", reviewStatus: "CLEAR" }));
    store.set("pending-1", wave({ id: "pending-1", reviewStatus: "PENDING_REVIEW" }));

    const { reEnvelopeBatch: run } = await actualWorker();
    await run({ limit: 5, force: true });

    expect(prisma.entry.update).not.toHaveBeenCalled();
    expect(prisma.entryMedia.update).not.toHaveBeenCalled();
    expect(store.get("clear-1")?.reviewStatus).toBe("CLEAR");
    expect(store.get("pending-1")?.reviewStatus).toBe("PENDING_REVIEW");
    expect(store.get("clear-1")?.media?.envelopedPath).toBe("enveloped/clear-1.mp4");
    expect(store.get("pending-1")?.media?.envelopedPath).toBe("enveloped/pending-1.mp4");
  });

  it("uses the same eligibility filter for the worker remaining count and the desk counter", async () => {
    store.set("clear-stale", wave({ id: "clear-stale", reviewStatus: "CLEAR" }));
    store.set("pending-stale", wave({ id: "pending-stale", reviewStatus: "PENDING_REVIEW" }));
    store.set(
      "already-done",
      wave({
        id: "already-done",
        reviewStatus: "CLEAR",
        media: { envelopedPath: "enveloped/already-done-read15-cv-pool-tube-xyz.mp4", blobPath: "entries/already-done.mp4", bytes: null },
      }),
    );
    store.set("no-envelope", wave({ id: "no-envelope", reviewStatus: "CLEAR", media: { envelopedPath: null, blobPath: "entries/no-envelope.mp4", bytes: null } }));
    store.set("flagged-1", wave({ id: "flagged-1", reviewStatus: "FLAGGED" }));
    store.set("removed-1", wave({ id: "removed-1", reviewStatus: "REMOVED" }));

    const { reEnvelopeBatch: run, countEnvelopesNeedingRefresh } = await actualWorker();
    expect(await countEnvelopesNeedingRefresh()).toBe(0);

    const first = await run({ limit: 1, force: true });
    expect(first.processed).toHaveLength(0);
    expect(first.remaining).toBe(0);
    expect(await countEnvelopesNeedingRefresh()).toBe(first.remaining);
    expect(store.get("clear-stale")?.media?.envelopedPath).toBe("enveloped/clear-stale.mp4");
    expect(store.get("pending-stale")?.media?.envelopedPath).toBe("enveloped/pending-stale.mp4");

    const second = await run({ limit: 5, force: true });
    expect(second.processed).toHaveLength(0);
    expect(second.remaining).toBe(0);
    expect(await countEnvelopesNeedingRefresh()).toBe(0);

    const workerWhere = prisma.entry.findMany.mock.calls[0]?.[0]?.where;
    const counterWhere = prisma.entry.findMany.mock.calls.at(-1)?.[0]?.where;
    expect(workerWhere).toEqual(reEnvelopeEligibilityWhere());
    expect(counterWhere).toEqual(reEnvelopeEligibilityWhere());
    expect(workerWhere).toEqual(counterWhere);
  });
});
