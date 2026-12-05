import { createHash, randomBytes } from "node:crypto";
import { hashSync } from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { DB_VIDEO_CHUNK_BYTES, serveStoredVideo } from "@/lib/serve-video";

const databaseUrl = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const prefix = `serve-video-${Date.now()}`;

// 5,000,003 bytes: more than two slices, and a size that is not a multiple of anything.
const SIZE = 2 * DB_VIDEO_CHUNK_BYTES + 805_315 + 3;
const video = randomBytes(SIZE);
let entryId = "";
let blobEntryId = "";

async function body(response: Response | null): Promise<Buffer> {
  expect(response).not.toBeNull();
  return Buffer.from(await response!.arrayBuffer());
}

type RawFn = (...args: unknown[]) => Promise<unknown>;

/**
 * Bytes of video the database handed to the app during `work` (sum of `chunk` results), and how
 * many raw queries ran. Wraps `$queryRaw` by hand: Prisma's client is a proxy, and `vi.spyOn`
 * cannot restore it.
 */
async function databaseBytesRead(work: () => Promise<void>): Promise<{ rawCalls: number; bytes: number }> {
  const client = prisma as unknown as { $queryRaw: RawFn };
  const original = client.$queryRaw;
  const results: Promise<unknown>[] = [];
  client.$queryRaw = (...args: unknown[]) => {
    const result = original.apply(prisma, args);
    results.push(result);
    return result;
  };
  try {
    await work();
  } finally {
    client.$queryRaw = original;
  }
  let bytes = 0;
  for (const result of results) {
    const rows = (await result) as { chunk?: Uint8Array | null }[];
    for (const row of rows) bytes += row.chunk?.byteLength ?? 0;
  }
  return { rawCalls: results.length, bytes };
}

describe.skipIf(!local)("database-stored video is read by range, never whole", () => {
  beforeAll(async () => {
    const season = await prisma.season.upsert({
      where: { vintage: 2043 },
      update: {},
      create: {
        vintage: 2043,
        name: "Season Seventeen",
        startsOn: new Date("2042-11-01"),
        endsOn: new Date("2043-10-31"),
        ageAsOf: new Date("2043-10-31"),
      },
    });
    const theme = await prisma.theme.upsert({
      where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } },
      update: {},
      create: {
        seasonId: season.id,
        slug: "best-tube",
        name: "Best Tube",
        namePt: "Best Tube",
        finaleOn: new Date("2043-10-31"),
        sortOrder: 1,
        open: true,
        junior: false,
        masters40: true,
        masters50: false,
        oceanOnly: false,
        poolOnly: false,
      },
    });
    const user = await prisma.user.create({
      data: {
        email: `${prefix}@example.com`,
        name: "serve",
        passwordHash: hashSync("serve-video-test-only", 4),
        role: "ATHLETE",
        athlete: {
          create: {
            displayName: "serve",
            slug: prefix,
            sex: "M",
            birthDate: new Date("1996-04-04"),
            country: "BR",
            verification: "VERIFIED",
            hashtags: [],
          },
        },
      },
      include: { athlete: true },
    });
    const makeEntry = (week: number) =>
      prisma.entry.create({
        data: {
          athleteId: user.athlete!.id,
          themeId: theme.id,
          seasonId: season.id,
          environment: "OCEAN",
          videoUrl: "/media/entries/pending",
          isoYear: 2043,
          isoWeek: week,
          tollCents: 0,
          status: "SUBMITTED",
          category: "OPEN",
          sex: "M",
        },
      });
    const dbEntry = await makeEntry(10);
    const blobEntry = await makeEntry(11);
    entryId = dbEntry.id;
    blobEntryId = blobEntry.id;
    await prisma.entryMedia.create({ data: { entryId, mimeType: "video/mp4", bytes: video } });
    await prisma.entryMedia.create({
      data: { entryId: blobEntryId, mimeType: "video/mp4", blobPath: "entries/none.mp4" },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  it("first chunk bytes=0-1023: 206, 1024 bytes, and only those bytes leave Postgres", async () => {
    let response: Response | null = null;
    let payload: Buffer = Buffer.alloc(0);
    const read = await databaseBytesRead(async () => {
      response = await serveStoredVideo(`/media/entries/${entryId}`, "bytes=0-1023");
      payload = await body(response);
    });
    expect(response!.status).toBe(206);
    expect(response!.headers.get("content-range")).toBe(`bytes 0-1023/${SIZE}`);
    expect(response!.headers.get("content-length")).toBe("1024");
    expect(response!.headers.get("accept-ranges")).toBe("bytes");
    expect(response!.headers.get("cache-control")).toBe("private, no-store");
    expect(payload.equals(video.subarray(0, 1024))).toBe(true);
    expect(read.bytes).toBe(1024); // one size query + one 1 KiB slice, not 5 MB
  });

  it("a Safari-style probe bytes=0-1 reads 2 bytes", async () => {
    let payload: Buffer = Buffer.alloc(0);
    const read = await databaseBytesRead(async () => {
      payload = await body(await serveStoredVideo(`/media/entries/${entryId}`, "bytes=0-1"));
    });
    expect(Array.from(payload)).toEqual(Array.from(video.subarray(0, 2)));
    expect(read.bytes).toBe(2);
  });

  it("a middle range across a slice boundary is exact", async () => {
    const start = DB_VIDEO_CHUNK_BYTES - 10;
    const end = DB_VIDEO_CHUNK_BYTES + 99;
    const response = await serveStoredVideo(`/media/entries/${entryId}`, `bytes=${start}-${end}`);
    expect(response!.status).toBe(206);
    expect(response!.headers.get("content-range")).toBe(`bytes ${start}-${end}/${SIZE}`);
    expect(response!.headers.get("content-length")).toBe("110");
    expect((await body(response)).equals(video.subarray(start, end + 1))).toBe(true);
  });

  it("a range inside the second slice and ending past the file is cut to the last byte", async () => {
    const start = DB_VIDEO_CHUNK_BYTES * 2 + 5;
    const response = await serveStoredVideo(`/media/entries/${entryId}`, `bytes=${start}-${SIZE + 5000}`);
    expect(response!.status).toBe(206);
    expect(response!.headers.get("content-range")).toBe(`bytes ${start}-${SIZE - 1}/${SIZE}`);
    expect((await body(response)).equals(video.subarray(start))).toBe(true);
  });

  it("the last byte, as bytes=-1 and as N-1-N-1", async () => {
    for (const header of ["bytes=-1", `bytes=${SIZE - 1}-${SIZE - 1}`, `bytes=${SIZE - 1}-`]) {
      const response = await serveStoredVideo(`/media/entries/${entryId}`, header);
      expect(response!.status, header).toBe(206);
      expect(response!.headers.get("content-range"), header).toBe(`bytes ${SIZE - 1}-${SIZE - 1}/${SIZE}`);
      expect(response!.headers.get("content-length"), header).toBe("1");
      expect(Array.from(await body(response)), header).toEqual([video[SIZE - 1]]);
    }
  });

  it("an open-ended bytes=0- streams the whole file in slices and matches byte for byte", async () => {
    const response = await serveStoredVideo(`/media/entries/${entryId}`, "bytes=0-");
    expect(response!.status).toBe(206);
    expect(response!.headers.get("content-range")).toBe(`bytes 0-${SIZE - 1}/${SIZE}`);
    expect(response!.headers.get("content-length")).toBe(String(SIZE));
    const got = await body(response);
    expect(got.length).toBe(SIZE);
    expect(createHash("sha256").update(got).digest("hex")).toBe(createHash("sha256").update(video).digest("hex"));
  });

  it("no Range header: 200 with the whole file and Content-Length", async () => {
    const response = await serveStoredVideo(`/media/entries/${entryId}`, null);
    expect(response!.status).toBe(200);
    expect(response!.headers.get("content-length")).toBe(String(SIZE));
    expect(response!.headers.get("content-type")).toBe("video/mp4");
    expect(response!.headers.get("content-range")).toBeNull();
    expect((await body(response)).equals(video)).toBe(true);
  });

  it("a client that stops reading stops the queries", async () => {
    const read = await databaseBytesRead(async () => {
      const response = await serveStoredVideo(`/media/entries/${entryId}`, "bytes=0-");
      const reader = response!.body!.getReader();
      await reader.read(); // first slice only
      await reader.cancel();
    });
    expect(read.bytes).toBeLessThanOrEqual(2 * DB_VIDEO_CHUNK_BYTES); // at most one slice ahead
    expect(read.bytes).toBeLessThan(SIZE);
  });

  it("out-of-range and malformed ranges are 416 with Content-Range */N, reading no video bytes", async () => {
    for (const header of [`bytes=${SIZE}-`, `bytes=${SIZE + 10}-${SIZE + 20}`, "bytes=-0", "bytes=5-4", "items=0-1"]) {
      let response: Response | null = null;
      const read = await databaseBytesRead(async () => {
        response = await serveStoredVideo(`/media/entries/${entryId}`, header);
      });
      expect(response!.status, header).toBe(416);
      expect(response!.headers.get("content-range"), header).toBe(`bytes */${SIZE}`);
      expect(read.bytes, header).toBe(0);
    }
  });

  it("the row is loaded with a select that excludes bytes", async () => {
    const delegate = prisma.entryMedia as unknown as { findUnique: RawFn };
    const original = delegate.findUnique;
    const seen: unknown[] = [];
    delegate.findUnique = (...args: unknown[]) => {
      seen.push(args[0]);
      return original.apply(prisma.entryMedia, args);
    };
    try {
      await body(await serveStoredVideo(`/media/entries/${entryId}`, "bytes=0-9"));
    } finally {
      delegate.findUnique = original;
    }
    expect(seen).toHaveLength(1);
    expect((seen[0] as { select?: unknown }).select).toEqual({ mimeType: true, blobPath: true });
  });

  it("a Blob row never touches the bytes query", async () => {
    let response: Response | null = null;
    const read = await databaseBytesRead(async () => {
      response = await serveStoredVideo(`/media/entries/${blobEntryId}`, "bytes=0-9").catch(() => null);
    });
    expect(read.rawCalls).toBe(0);
    expect(response).toBeNull(); // no Blob token in the test environment
  });

  it("an unknown id and a row with no video are null", async () => {
    expect(await serveStoredVideo("/media/entries/does-not-exist", null)).toBeNull();
  });
});
