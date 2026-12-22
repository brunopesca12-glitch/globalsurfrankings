import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGNED_BLOB_URL_MAX_MS, PRIVATE_BLOB_URL_TTL_MS, privateOriginalUrlExpiry } from "@/lib/blob-access";
import { PRIVATE_VIDEO_PREFIX } from "@/lib/blob-object";

const TOKEN = "vercel_blob_rw_teststore_notasecret";
const CRON = "cron-test-secret";

const del = vi.hoisted(() => vi.fn(async (_target?: string) => undefined));
const put = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
const head = vi.hoisted(() => vi.fn());
const list = vi.hoisted(() => vi.fn());
const issueSignedToken = vi.hoisted(() => vi.fn());
const presignUrl = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob", () => ({
  del,
  put,
  get,
  head,
  list,
  issueSignedToken,
  presignUrl,
}));

const prisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn(),
  },
  guardian: { findUnique: vi.fn() },
  guardianConsent: { deleteMany: vi.fn() },
  emailOutbox: { deleteMany: vi.fn() },
  voteCommit: { findMany: vi.fn(), updateMany: vi.fn() },
  entry: { deleteMany: vi.fn(), findMany: vi.fn(async () => [] as { videoUrl: string }[]) },
  entryMedia: { findUnique: vi.fn(), findMany: vi.fn() },
  privateFootage: { findMany: vi.fn(), deleteMany: vi.fn(), update: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ prisma }));

import { GET as compliance } from "@/app/api/cron/compliance/route";
import { GET as purgeFootage } from "@/app/api/cron/purge-footage/route";
import { abandonedWaveBlobPaths, blobReferencePath, orphanedEntryBlobPaths } from "@/lib/blob-object";
import { eraseAccount, footageBlobTargets } from "@/lib/erasure";
import { signPrivateBlobRead } from "@/lib/private-blob";
import { serveStoredVideo } from "@/lib/serve-video";

const saved = {
  token: process.env.BLOB_READ_WRITE_TOKEN,
  cron: process.env.CRON_SECRET,
};

function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

function cronRequest(path: string): Request {
  return new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${CRON}` } });
}

describe("private blob video", () => {
  beforeEach(() => {
    del.mockReset();
    del.mockResolvedValue(undefined);
    get.mockReset();
    head.mockReset();
    list.mockReset();
    issueSignedToken.mockReset();
    presignUrl.mockReset();
    prisma.entryMedia.findUnique.mockReset();
    prisma.entryMedia.findMany.mockReset();
    prisma.entryMedia.findMany.mockResolvedValue([]);
    prisma.privateFootage.findMany.mockReset();
    prisma.privateFootage.deleteMany.mockReset();
    prisma.user.findUnique.mockReset();
    prisma.user.findMany.mockReset();
    prisma.user.delete.mockReset();
    prisma.guardian.findUnique.mockReset();
    prisma.guardianConsent.deleteMany.mockReset();
    prisma.emailOutbox.deleteMany.mockReset();
    prisma.voteCommit.findMany.mockReset();
    prisma.entry.deleteMany.mockReset();
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
    process.env.CRON_SECRET = CRON;
  });

  afterEach(() => {
    if (saved.token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = saved.token;
    if (saved.cron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved.cron;
  });

  it("plays an old row from its bytes, including a Range", async () => {
    const bytes = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    prisma.entryMedia.findUnique.mockResolvedValue({ bytes, mimeType: "video/mp4", blobPath: null });
    const whole = await serveStoredVideo("/media/entries/old", null);
    expect(whole?.status).toBe(200);
    expect(Array.from(new Uint8Array(await whole!.arrayBuffer()))).toEqual(Array.from(bytes));
    const part = await serveStoredVideo("/media/entries/old", "bytes=2-5");
    expect(part?.status).toBe(206);
    expect(part?.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(part?.headers.get("accept-ranges")).toBe("bytes");
    expect(Array.from(new Uint8Array(await part!.arrayBuffer()))).toEqual([2, 3, 4, 5]);
    expect(get).not.toHaveBeenCalled();
    expect(head).not.toHaveBeenCalled();
  });

  it("serves a Blob pathname with Range 206 and does not publish the URL", async () => {
    prisma.entryMedia.findUnique.mockResolvedValue({
      bytes: null,
      mimeType: "video/mp4",
      blobPath: "entries/play.mp4",
    });
    head.mockResolvedValue({ size: 10 });
    const upstream = streamOf(Uint8Array.from([4, 5, 6, 7]));
    get.mockResolvedValue({
      statusCode: 200,
      stream: upstream,
      headers: new Headers({ "content-range": "bytes 4-7/10", "content-length": "4" }),
      blob: { size: 4 },
    });
    const response = await serveStoredVideo("/media/entries/e1", "bytes=4-7");
    expect(response?.status).toBe(206);
    expect(response?.body).toBe(upstream);
    expect(response?.headers.get("content-range")).toBe("bytes 4-7/10");
    expect(response?.headers.get("content-length")).toBe("4");
    expect(response?.headers.get("cache-control")).toBe("private, no-store");
    expect(response?.headers.get("location")).toBeNull();
    expect(Array.from(new Uint8Array(await response!.arrayBuffer()))).toEqual([4, 5, 6, 7]);
    expect(get).toHaveBeenCalledWith(
      "entries/play.mp4",
      expect.objectContaining({ access: "private", token: TOKEN, headers: { Range: "bytes=4-7" } }),
    );
    expect(PRIVATE_VIDEO_PREFIX.startsWith("waves/")).toBe(false);
  });

  it("refuses a Range past the end of a Blob video", async () => {
    prisma.entryMedia.findUnique.mockResolvedValue({
      bytes: null,
      mimeType: "video/mp4",
      blobPath: "entries/play.mp4",
    });
    head.mockResolvedValue({ size: 10 });
    // The Range is forwarded once; the Blob store answers 416 (the SDK throws), and only then is the size read.
    get.mockRejectedValueOnce(new Error("Failed to fetch blob: 416 Range Not Satisfiable"));
    const response = await serveStoredVideo("/media/entries/e1", "bytes=20-");
    expect(response?.status).toBe(416);
    expect(response?.headers.get("content-range")).toBe("bytes */10");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("keeps a signed read under one hour and on the private host", async () => {
    const now = 1_700_000_000_000;
    issueSignedToken.mockResolvedValue({ clientSigningToken: "client", delegationToken: "delegation" });
    presignUrl.mockResolvedValue({
      presignedUrl: "https://storeid.private.blob.vercel-storage.com/entries/a.mp4?token=short",
    });
    const url = await signPrivateBlobRead("entries/a.mp4", now);
    expect(privateOriginalUrlExpiry(now) - now).toBe(PRIVATE_BLOB_URL_TTL_MS);
    expect(PRIVATE_BLOB_URL_TTL_MS).toBeLessThanOrEqual(SIGNED_BLOB_URL_MAX_MS);
    expect(SIGNED_BLOB_URL_MAX_MS).toBe(60 * 60 * 1000);
    expect(issueSignedToken).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: "entries/a.mp4",
        operations: ["get"],
        validUntil: now + PRIVATE_BLOB_URL_TTL_MS,
        token: TOKEN,
      }),
    );
    expect(presignUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        operation: "get",
        pathname: "entries/a.mp4",
        access: "private",
        validUntil: now + PRIVATE_BLOB_URL_TTL_MS,
      }),
    );
    expect(new URL(url).hostname.endsWith(".private.blob.vercel-storage.com")).toBe(true);
    expect(url).not.toContain(".public.blob.");
  });

  it("deletes every Blob for an erased account, and a missing object does not stop it", async () => {
    expect(
      footageBlobTargets([
        {
          videoUrl: "https://abc.private.blob.vercel-storage.com/waves/legacy.mp4",
          media: { blobPath: "entries/play.mp4" },
          privateFootage: { blobPath: "entries/orig.mp4" },
        },
        { videoUrl: "/media/entries/local", media: null, privateFootage: { blobPath: null } },
      ]),
    ).toEqual([
      "https://abc.private.blob.vercel-storage.com/waves/legacy.mp4",
      "entries/play.mp4",
      "entries/orig.mp4",
    ]);
    prisma.user.findUnique.mockResolvedValue({
      id: "u1",
      email: "surfer@gsr.surf",
      athlete: {
        entries: [
          {
            id: "e1",
            videoUrl: "https://abc.private.blob.vercel-storage.com/waves/legacy.mp4",
            media: { blobPath: "entries/play.mp4" },
            privateFootage: { blobPath: "entries/orig.mp4" },
          },
        ],
      },
    });
    prisma.guardian.findUnique.mockResolvedValue(null);
    prisma.voteCommit.findMany.mockResolvedValue([]);
    prisma.entry.deleteMany.mockResolvedValue({ count: 1 });
    prisma.user.delete.mockResolvedValue({});
    del.mockRejectedValue(new Error("The requested blob does not exist"));
    await expect(eraseAccount("u1")).resolves.toEqual({ commitsKept: 0, blobs: 3 });
    expect(del).toHaveBeenCalledWith("https://abc.private.blob.vercel-storage.com/waves/legacy.mp4", { token: TOKEN });
    expect(del).toHaveBeenCalledWith("entries/play.mp4", { token: TOKEN });
    expect(del).toHaveBeenCalledWith("entries/orig.mp4", { token: TOKEN });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: "u1" } });
  });

  it("does not erase the account when a Blob delete fails, and records the failure", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "u1",
      email: "surfer@gsr.surf",
      athlete: {
        entries: [
          {
            id: "e1",
            videoUrl: "/media/entries/e1",
            media: { blobPath: "entries/play.mp4" },
            privateFootage: { blobPath: null },
          },
        ],
      },
    });
    prisma.guardian.findUnique.mockResolvedValue(null);
    del.mockRejectedValue(new Error("store suspended"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(eraseAccount("u1")).rejects.toThrow("blob delete failed");
    expect(errorLog.mock.calls.flat().join(" ")).toContain("gsr-blob-delete-failed entries/play.mp4");
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(prisma.entry.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes abandoned intake blobs from the compliance cron", async () => {
    prisma.guardianConsent.deleteMany.mockResolvedValue({ count: 0 });
    prisma.emailOutbox.deleteMany.mockResolvedValue({ count: 0 });
    prisma.user.findMany.mockResolvedValue([]);
    prisma.privateFootage.findMany.mockResolvedValue([]);
    prisma.privateFootage.deleteMany.mockResolvedValue({ count: 0 });
    list.mockResolvedValue({
      hasMore: false,
      blobs: [
        {
          url: "https://storeid.private.blob.vercel-storage.com/waves/old.mp4",
          pathname: "waves/old.mp4",
          uploadedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          size: 8,
        },
        {
          url: "https://storeid.private.blob.vercel-storage.com/waves/fresh.mp4",
          pathname: "waves/fresh.mp4",
          uploadedAt: new Date(),
          size: 8,
        },
      ],
    });
    const response = await compliance(cronRequest("/api/cron/compliance"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, blobs: 1 });
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ prefix: "waves/", token: TOKEN }));
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith("waves/old.mp4", { token: TOKEN });
  });

  it("never deletes a waves/ blob that an EntryMedia, PrivateFootage or Entry references (Plano v2 item 11)", async () => {
    prisma.guardianConsent.deleteMany.mockResolvedValue({ count: 0 });
    prisma.emailOutbox.deleteMany.mockResolvedValue({ count: 0 });
    prisma.user.findMany.mockResolvedValue([]);
    prisma.entryMedia.findMany.mockResolvedValue([{ blobPath: "waves/ranked.mp4" }]);
    prisma.privateFootage.findMany.mockImplementation(async (args?: { where?: { retainUntil?: unknown } }) => {
      if (args?.where?.retainUntil) return [];
      return [{ blobPath: "/waves/footage.mp4" }];
    });
    prisma.privateFootage.deleteMany.mockResolvedValue({ count: 0 });
    prisma.entry.findMany.mockResolvedValue([
      { videoUrl: "https://storeid.private.blob.vercel-storage.com/waves/linked.mp4?download=1" },
    ]);
    const old = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    list.mockImplementation(async ({ prefix }: { prefix: string }) => ({
      hasMore: false,
      blobs:
        prefix === "waves/"
          ? ["ranked", "footage", "linked", "orphan"].map((name) => ({
              url: `https://storeid.private.blob.vercel-storage.com/waves/${name}.mp4`,
              pathname: `waves/${name}.mp4`,
              uploadedAt: old,
              size: 8,
            }))
          : [],
    }));
    const response = await compliance(cronRequest("/api/cron/compliance"));
    await expect(response.json()).resolves.toMatchObject({ ok: true, blobs: 1 });
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith("waves/orphan.mp4", { token: TOKEN });
    list.mockReset();
    prisma.entry.findMany.mockResolvedValue([]);
  });

  it("selects only unreferenced, stale waves/ objects", () => {
    const now = new Date("2026-12-08T08:30:00.000Z");
    const day = 24 * 60 * 60 * 1000;
    expect(
      abandonedWaveBlobPaths(
        [
          { pathname: "waves/kept.mp4", uploadedAt: new Date(now.getTime() - 3 * day) },
          { pathname: "waves/orphan.mp4", uploadedAt: new Date(now.getTime() - 3 * day) },
          { pathname: "waves/fresh.mp4", uploadedAt: new Date(now.getTime() - 60 * 1000) },
          { pathname: "entries/x.mp4", uploadedAt: new Date(now.getTime() - 3 * day) },
        ],
        new Set(["waves/kept.mp4"]),
        now,
      ),
    ).toEqual(["waves/orphan.mp4"]);
    expect(blobReferencePath("https://s.private.blob.vercel-storage.com/waves/a%20b.mp4?x=1")).toBe("waves/a b.mp4");
    expect(blobReferencePath("/waves/c.mp4")).toBe("waves/c.mp4");
    expect(blobReferencePath(null)).toBeNull();
  });

  it("selects stale entries/ objects that no row references, and leaves fresh and referenced ones", () => {
    const now = new Date("2026-12-04T20:00:00.000Z");
    const day = 24 * 60 * 60 * 1000;
    const selected = orphanedEntryBlobPaths(
      [
        { pathname: "entries/orphan.mp4", uploadedAt: new Date(now.getTime() - 2 * day) },
        { pathname: "entries/fresh.mp4", uploadedAt: new Date(now.getTime() - 60 * 60 * 1000) },
        { pathname: "entries/kept.mp4", uploadedAt: new Date(now.getTime() - 3 * day) },
        { pathname: "waves/old.mp4", uploadedAt: new Date(now.getTime() - 3 * day) },
      ],
      new Set(["entries/kept.mp4"]),
      now,
    );
    expect(selected).toEqual(["entries/orphan.mp4"]);
  });

  it("deletes retained private originals from the purge cron, including a missing object", async () => {
    prisma.privateFootage.findMany.mockResolvedValue([
      { entryId: "gone", blobPath: "entries/old.mp4" },
      { entryId: "already", blobPath: "entries/missing.mp4" },
      { entryId: "retry", blobPath: "entries/locked.mp4" },
      { entryId: "legacy", blobPath: null },
    ]);
    prisma.privateFootage.deleteMany.mockResolvedValue({ count: 3 });
    del.mockImplementation(async (target?: string) => {
      if (target === "entries/missing.mp4") throw new Error("The requested blob does not exist");
      if (target === "entries/locked.mp4") throw new Error("store suspended");
    });
    const response = await purgeFootage(cronRequest("/api/cron/purge-footage"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, removed: 3 });
    expect(del).toHaveBeenCalledWith("entries/old.mp4", { token: TOKEN });
    expect(del).toHaveBeenCalledWith("entries/missing.mp4", { token: TOKEN });
    expect(del).toHaveBeenCalledWith("entries/locked.mp4", { token: TOKEN });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await purgeFootage(cronRequest("/api/cron/purge-footage"));
    expect(errorLog.mock.calls.flat().join(" ")).toContain("gsr-blob-delete-failed entries/locked.mp4");
    expect(prisma.privateFootage.deleteMany).toHaveBeenCalledWith({
      where: { entryId: { in: ["gone", "already", "legacy"] } },
    });
  });

  it("deletes expired private originals from the daily compliance job", async () => {
    prisma.guardianConsent.deleteMany.mockResolvedValue({ count: 0 });
    prisma.emailOutbox.deleteMany.mockResolvedValue({ count: 0 });
    prisma.user.findMany.mockResolvedValue([]);
    prisma.entryMedia.findMany.mockResolvedValue([]);
    prisma.entry.findMany.mockResolvedValue([]);
    prisma.privateFootage.findMany.mockImplementation(async (args?: { where?: { retainUntil?: unknown } }) => {
      if (args?.where?.retainUntil) return [{ entryId: "due", blobPath: "entries/expired.mp4" }];
      return [];
    });
    prisma.privateFootage.deleteMany.mockResolvedValue({ count: 1 });
    list.mockResolvedValue({ hasMore: false, blobs: [] });
    const response = await compliance(cronRequest("/api/cron/compliance"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, originals: 1 });
    expect(del).toHaveBeenCalledWith("entries/expired.mp4", { token: TOKEN });
    expect(prisma.privateFootage.deleteMany).toHaveBeenCalledWith({ where: { entryId: { in: ["due"] } } });
  });
});
