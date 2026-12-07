import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "vercel_blob_rw_teststore_notasecret";
const FILE = new Uint8Array(Array.from({ length: 1000 }, (_, i) => i % 251));

const get = vi.hoisted(() => vi.fn());
const head = vi.hoisted(() => vi.fn());
vi.mock("@vercel/blob", () => ({ get, head, issueSignedToken: vi.fn(), presignUrl: vi.fn() }));

const prisma = vi.hoisted(() => ({ entryMedia: { findUnique: vi.fn() } }));
vi.mock("@/lib/db", () => ({ prisma }));

import { forwardableRange, streamPrivateBlob, totalFromContentRange } from "@/lib/private-blob";
import { serveStoredVideo } from "@/lib/serve-video";

/** A stand-in for the Blob CDN: honours one Range like the real store, and throws on 416 like the SDK. */
function fakeBlobGet(_path: string, options: { headers?: Record<string, string> }) {
  const range = options.headers?.Range;
  const body = (bytes: Uint8Array) => new Response(new Uint8Array(bytes)).body!;
  if (!range) {
    return Promise.resolve({
      statusCode: 200,
      stream: body(FILE),
      headers: new Headers({ "content-length": String(FILE.length) }),
      blob: { size: FILE.length, contentType: "video/mp4" },
    });
  }
  const suffix = /^bytes=-(\d+)$/.exec(range);
  const span = /^bytes=(\d+)-(\d*)$/.exec(range);
  let start: number;
  let end: number;
  if (suffix) {
    start = Math.max(0, FILE.length - Number(suffix[1]));
    end = FILE.length - 1;
  } else {
    start = Number(span![1]);
    end = span![2] ? Math.min(Number(span![2]), FILE.length - 1) : FILE.length - 1;
  }
  if (start >= FILE.length) return Promise.reject(new Error("Failed to fetch blob: 416 Range Not Satisfiable"));
  const slice = FILE.subarray(start, end + 1);
  return Promise.resolve({
    statusCode: 200,
    stream: body(slice),
    headers: new Headers({
      "content-length": String(slice.length),
      "content-range": `bytes ${start}-${end}/${FILE.length}`,
    }),
    blob: { size: slice.length, contentType: "video/mp4" },
  });
}

async function bytesOf(response: Response): Promise<Uint8Array> {
  return new Uint8Array(await response.arrayBuffer());
}

describe("private Blob playback: one Blob request per Range (no head())", () => {
  beforeEach(() => {
    vi.stubEnv("STAGING_BLOB_READ_WRITE_TOKEN", TOKEN);
    get.mockImplementation(fakeBlobGet);
    head.mockResolvedValue({ size: FILE.length });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("answers a byte range with 206, the right bytes and the total from Content-Range, without head()", async () => {
    const res = (await streamPrivateBlob("entries/w.mp4", "video/mp4", "bytes=100-199"))!;
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 100-199/1000");
    expect(res.headers.get("content-length")).toBe("100");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(Array.from(await bytesOf(res))).toEqual(Array.from(FILE.subarray(100, 200)));
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0]![1].headers).toEqual({ Range: "bytes=100-199" });
    expect(head).not.toHaveBeenCalled();
  });

  it("serves the moov-at-the-end request (open and suffix ranges) as 206 without head()", async () => {
    const open = (await streamPrivateBlob("entries/w.mp4", "video/mp4", "bytes=990-"))!;
    expect(open.status).toBe(206);
    expect(open.headers.get("content-range")).toBe("bytes 990-999/1000");
    const tail = (await streamPrivateBlob("entries/w.mp4", "video/mp4", "bytes=-5"))!;
    expect(tail.status).toBe(206);
    expect(Array.from(await bytesOf(tail))).toEqual(Array.from(FILE.subarray(995)));
    expect(head).not.toHaveBeenCalled();
  });

  it("still answers 416 with the real size for a range past the end or a multi-range header", async () => {
    const past = (await streamPrivateBlob("entries/w.mp4", "video/mp4", "bytes=5000-"))!;
    expect(past.status).toBe(416);
    expect(past.headers.get("content-range")).toBe("bytes */1000");
    const multi = (await streamPrivateBlob("entries/w.mp4", "video/mp4", "bytes=0-1,5-6"))!;
    expect(multi.status).toBe(416);
    expect(multi.headers.get("content-range")).toBe("bytes */1000");
  });

  it("plays through serveStoredVideo for a /media/entries clip with one Blob call per request", async () => {
    prisma.entryMedia.findUnique.mockResolvedValue({ entryId: "e1", mimeType: "video/mp4", bytes: null, blobPath: "entries/w.mp4" });
    const first = (await serveStoredVideo("/media/entries/e1", "bytes=0-1"))!;
    expect(first.status).toBe(206);
    expect(first.headers.get("content-range")).toBe("bytes 0-1/1000");
    const whole = (await serveStoredVideo("/media/entries/e1", null))!;
    expect(whole.status).toBe(200);
    expect((await bytesOf(whole)).length).toBe(1000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(head).not.toHaveBeenCalled();
  });

  it("parses ranges and Content-Range totals", () => {
    expect(forwardableRange(" bytes=0-1 ")).toBe("bytes=0-1");
    expect(forwardableRange("bytes=9-3")).toBeNull();
    expect(forwardableRange("bytes=-0")).toBeNull();
    expect(forwardableRange("items=0-1")).toBeNull();
    expect(totalFromContentRange("bytes 0-1/16471524")).toBe(16471524);
    expect(totalFromContentRange("bytes 0-1/*")).toBeNull();
    expect(totalFromContentRange(null)).toBeNull();
  });
});
