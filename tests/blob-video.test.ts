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
  entry: { deleteMany: vi.fn() },
  entryMedia: { findUnique: vi.fn(), findMany: vi.fn() },
  $queryRaw: vi.fn(),
  privateFootage: { findMany: vi.fn(), deleteMany: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ prisma }));

import { GET as compliance } from "@/app/api/cron/compliance/route";
import { GET as purgeFootage } from "@/app/api/cron/purge-footage/route";
import { orphanedEntryBlobPaths } from "@/lib/blob-object";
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
    prisma.$queryRaw.mockReset();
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

  it("plays an old row from its bytes, including a Range, reading only the slice", async () => {
    const bytes = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    prisma.entryMedia.findUnique.mockResolvedValue({ mimeType: "video/mp4", blobPath: null });
    // The database answers the size query, then one slice per pull (the test plays substring).
    prisma.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      if (strings.join("?").includes("octet_length")) return [{ size: bytes.byteLength }];
      const [from, length] = values as [number, number];
      return [{ chunk: Buffer.from(bytes.subarray(from - 1, from - 1 + length)) }];
    });
    const whole = await serveStoredVideo("/media/entries/old", null);
    expect(whole?.status).toBe(200);
    expect(whole?.headers.get("content-length")).toBe("10");
    expect(Array.from(new Uint8Array(await whole!.arrayBuffer()))).toEqual(Array.from(bytes));
    const part = await serveStoredVideo("/media/entries/old", "bytes=2-5");
    expect(part?.status).toBe(206);
    expect(part?.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(part?.headers.get("accept-ranges")).toBe("bytes");
    expect(Array.from(new Uint8Array(await part!.arrayBuffer()))).toEqual([2, 3, 4, 5]);
    // The row is read without `bytes`.
    for (const call of prisma.entryMedia.findUnique.mock.calls) {
      expect(call[0].select).toEqual({ mimeType: true, blobPath: true });
    }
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
    const response = await serveStoredVideo("/media/entries/e1", "bytes=20-");
    expect(response?.status).toBe(416);
    expect(response?.headers.get("content-range")).toBe("bytes */10");
    expect(get).not.toHaveBeenCalled();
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
    expect(list).toHaveBeenCalledWith({ prefix: "waves/", token: TOKEN });
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith("waves/old.mp4", { token: TOKEN });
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
});
