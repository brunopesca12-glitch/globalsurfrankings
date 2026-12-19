import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  entry: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  privateFootage: { findUnique: vi.fn() },
  entryMedia: { findUnique: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ prisma }));

vi.mock("@vercel/blob", () => ({
  get: vi.fn(),
}));

vi.mock("@/lib/video-frames", () => ({
  sampleFrames: vi.fn(),
}));

import { backfillMissingWaveHashes, countMissingWaveHashes } from "@/lib/recompute-hashes";
import { sampleFrames } from "@/lib/video-frames";

const complete = Array.from({ length: 24 }, (_, i) => `hash${String(i).padStart(2, "0")}`);

describe("backfillMissingWaveHashes helper", () => {
  beforeEach(() => {
    prisma.entry.count.mockReset();
    prisma.entry.findMany.mockReset();
    prisma.entry.findUnique.mockReset();
    prisma.entry.update.mockReset();
    prisma.privateFootage.findUnique.mockReset();
    prisma.entryMedia.findUnique.mockReset();
    vi.mocked(sampleFrames).mockReset();
  });

  it("counts missing hashes with the same filter the CLI used", async () => {
    prisma.entry.count.mockResolvedValue(11);
    await expect(countMissingWaveHashes()).resolves.toBe(11);
    expect(prisma.entry.count).toHaveBeenCalledWith({
      where: { OR: [{ contentSha256: null }, { frameHashes: { equals: [] } }] },
    });
  });

  it("updates missing rows, lists deleted files, and is a no-op on a second pass", async () => {
    prisma.entry.count.mockResolvedValueOnce(3).mockResolvedValueOnce(1).mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    prisma.entry.findMany
      .mockResolvedValueOnce([
        { id: "ok-1", contentSha256: null, frameHashes: [] },
        { id: "gone-1", contentSha256: null, frameHashes: [] },
        { id: "bad-1", contentSha256: null, frameHashes: [] },
      ])
      .mockResolvedValueOnce([]);
    prisma.entry.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id === "ok-1" || where.id === "gone-1" || where.id === "bad-1") {
        return { contentSha256: null, frameHashes: [] };
      }
      return { contentSha256: "abc", frameHashes: complete };
    });
    prisma.privateFootage.findUnique.mockImplementation(async ({ where }: { where: { entryId: string } }) => {
      if (where.entryId === "ok-1") return { bytes: Uint8Array.from([1, 2, 3, 4]), blobPath: null };
      return { bytes: null, blobPath: null };
    });
    prisma.entryMedia.findUnique.mockImplementation(async ({ where }: { where: { entryId: string } }) => {
      if (where.entryId === "bad-1") return { bytes: Uint8Array.from([9, 9, 9]), blobPath: null };
      return null;
    });
    prisma.entry.update.mockResolvedValue({});
    vi.mocked(sampleFrames).mockImplementation(async (bytes: Uint8Array) => {
      if (bytes.byteLength === 4) {
        return {
          hashes: complete,
          dense: { full: [], center: [], fullFlipped: [], centerFlipped: [] },
          jpegs: [],
          duration: 1,
          probeText: "",
        };
      }
      throw new Error("ffmpeg");
    });

    const first = await backfillMissingWaveHashes();
    expect(first).toEqual({
      beforeMissing: 3,
      afterMissing: 1,
      updated: 1,
      updatedIds: ["ok-1"],
      missingFileIds: ["gone-1"],
      failed: [{ id: "bad-1", reason: "ffmpeg" }],
    });
    expect(prisma.entry.update).toHaveBeenCalledTimes(1);

    const second = await backfillMissingWaveHashes();
    expect(second.updated).toBe(0);
    expect(second.updatedIds).toEqual([]);
    expect(second.beforeMissing).toBe(1);
    expect(second.afterMissing).toBe(1);
  });

  it("honors limit when listing missing rows", async () => {
    prisma.entry.count.mockResolvedValue(4);
    prisma.entry.findMany.mockResolvedValue([]);
    await backfillMissingWaveHashes({ limit: 2 });
    expect(prisma.entry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 2,
        orderBy: { createdAt: "asc" },
      }),
    );
  });
});
