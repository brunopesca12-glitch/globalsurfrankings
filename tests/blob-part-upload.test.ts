import { describe, expect, it, vi } from "vitest";
import { PART_BYTES, partSlices, sendsPartsAsBlobs, uploadInBlobParts } from "@/lib/blob-part-upload";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1";
const IOS_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";
const DESKTOP_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";

describe("WebKit wave upload (iPhone 13 'upload stopped making progress', 07/12)", () => {
  it("sends Blob parts on every WebKit engine and keeps the SDK stream path elsewhere", () => {
    expect(sendsPartsAsBlobs(IPHONE)).toBe(true);
    expect(sendsPartsAsBlobs(IOS_CHROME)).toBe(true);
    expect(sendsPartsAsBlobs(MAC_SAFARI)).toBe(true);
    expect(sendsPartsAsBlobs(DESKTOP_CHROME)).toBe(false);
    expect(sendsPartsAsBlobs(ANDROID_CHROME)).toBe(false);
    expect(sendsPartsAsBlobs(FIREFOX)).toBe(false);
  });

  it("cuts 8 MB parts with a short last part and never an empty one", () => {
    expect(partSlices(0)).toEqual([]);
    expect(partSlices(PART_BYTES).map((p) => p.end - p.start)).toEqual([PART_BYTES]);
    const parts = partSlices(20 * 1024 * 1024);
    expect(parts.map((p) => p.partNumber)).toEqual([1, 2, 3]);
    expect(parts.map((p) => p.end - p.start)).toEqual([PART_BYTES, PART_BYTES, 4 * 1024 * 1024]);
  });

  it("gets the token from /api/video-upload, sends every part as a plain Blob (no stream), reports progress, completes", async () => {
    const size = 20 * 1024 * 1024;
    const file = new Blob([new Uint8Array(size)], { type: "video/mp4" });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ type: "blob.generate-client-token", clientToken: "vercel_blob_client_x_y_z_t" }), { status: 200 }));
    const bodies: unknown[] = [];
    const complete = vi.fn(async () => ({ url: "https://store.private.blob.vercel-storage.com/waves/a.mp4" }));
    const createMultipartUploader = vi.fn(async () => ({
      uploadPart: async (partNumber: number, body: Blob) => {
        bodies.push(body);
        return { etag: `e${partNumber}`, partNumber };
      },
      complete,
    }));
    const progress: number[] = [];
    const result = await uploadInBlobParts(
      { fetch: fetchMock as unknown as typeof fetch, createMultipartUploader },
      { file, pathname: "waves/a.mp4", handleUploadUrl: "/api/video-upload", clientPayload: '{"theme":"best-tube"}', access: "private", contentType: "video/mp4", onProgress: (p) => progress.push(p) },
    );
    expect(result.url).toContain("blob.vercel-storage.com");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/video-upload");
    expect(JSON.parse(String(init.body))).toEqual({
      type: "blob.generate-client-token",
      payload: { pathname: "waves/a.mp4", clientPayload: '{"theme":"best-tube"}', multipart: true },
    });
    expect(createMultipartUploader).toHaveBeenCalledWith("waves/a.mp4", expect.objectContaining({ access: "private", token: "vercel_blob_client_x_y_z_t" }));
    expect(bodies).toHaveLength(3);
    for (const body of bodies) {
      expect(body).toBeInstanceOf(Blob);
      expect(body instanceof ReadableStream).toBe(false);
    }
    expect((bodies as Blob[]).reduce((n, b) => n + b.size, 0)).toBe(size);
    expect(progress).toEqual([0, 40, 80, 100]);
    expect(complete).toHaveBeenCalledWith([
      { etag: "e1", partNumber: 1 },
      { etag: "e2", partNumber: 2 },
      { etag: "e3", partNumber: 3 },
    ]);
  });

  it("surfaces the server refusal from the token route and sends no part", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: "Sign in to upload a wave." }), { status: 400 }));
    const createMultipartUploader = vi.fn();
    await expect(
      uploadInBlobParts(
        { fetch: fetchMock as unknown as typeof fetch, createMultipartUploader },
        { file: new Blob([new Uint8Array(10)]), pathname: "waves/a.mp4", handleUploadUrl: "/api/video-upload", clientPayload: null, access: "private", contentType: "video/mp4" },
      ),
    ).rejects.toThrow("Sign in to upload a wave.");
    expect(createMultipartUploader).not.toHaveBeenCalled();
  });

  it("stops between parts once aborted", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ clientToken: "vercel_blob_client_a_b_c_d" }), { status: 200 }));
    const sent: number[] = [];
    const createMultipartUploader = vi.fn(async () => ({
      uploadPart: async (partNumber: number) => {
        sent.push(partNumber);
        controller.abort();
        return { etag: "e", partNumber };
      },
      complete: vi.fn(),
    }));
    await expect(
      uploadInBlobParts(
        { fetch: fetchMock as unknown as typeof fetch, createMultipartUploader },
        { file: new Blob([new Uint8Array(3 * 1024)]), pathname: "waves/a.mp4", handleUploadUrl: "/api/video-upload", clientPayload: null, access: "private", contentType: "video/mp4", signal: controller.signal, partBytes: 1024 },
      ),
    ).rejects.toThrow(/aborted/);
    expect(sent).toEqual([1]);
  });
});
