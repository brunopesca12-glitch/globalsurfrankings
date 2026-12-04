import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { respondWithVideo } from "@/lib/judge-media";
import { videoBytesResponse } from "@/lib/serve-video";
import { byteRange } from "@/lib/video-bytes";

const bytes = Uint8Array.from({ length: 10 }, (_, index) => index + 1);

async function readBody(response: Response): Promise<number[]> {
  return Array.from(new Uint8Array(await response.arrayBuffer()));
}

describe("range parsing", () => {
  it("answers a bounded range with 206, Content-Range, and Content-Length", async () => {
    expect(byteRange("bytes=0-3", 10)).toEqual({ start: 0, end: 3 });
    const response = videoBytesResponse(bytes, "video/mp4", "bytes=0-3");
    expect(response.status).toBe(206);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect(response.headers.get("Content-Range")).toBe("bytes 0-3/10");
    expect(response.headers.get("Content-Length")).toBe("4");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await readBody(response)).toEqual([1, 2, 3, 4]);
  });

  it("answers an open-ended bytes=0- with 206 through the last byte", async () => {
    expect(byteRange("bytes=0-", 10)).toEqual({ start: 0, end: 9 });
    const response = videoBytesResponse(bytes, "video/mp4", "bytes=0-");
    expect(response.status).toBe(206);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Range")).toBe("bytes 0-9/10");
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(await readBody(response)).toEqual(Array.from(bytes));
  });

  it("answers a suffix range with the trailing bytes", async () => {
    expect(byteRange("bytes=-4", 10)).toEqual({ start: 6, end: 9 });
    expect(byteRange("bytes=-500", 10)).toEqual({ start: 0, end: 9 });
    const response = videoBytesResponse(bytes, "video/mp4", "bytes=-4");
    expect(response.status).toBe(206);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Range")).toBe("bytes 6-9/10");
    expect(response.headers.get("Content-Length")).toBe("4");
    expect(await readBody(response)).toEqual([7, 8, 9, 10]);
    const whole = videoBytesResponse(bytes, "video/mp4", "bytes=-500");
    expect(whole.status).toBe(206);
    expect(whole.headers.get("Content-Range")).toBe("bytes 0-9/10");
    expect(whole.headers.get("Content-Length")).toBe("10");
  });

  it("answers an unsatisfiable range with 416", () => {
    expect(byteRange("bytes=20-", 10)).toBe("invalid");
    expect(byteRange("bytes=-0", 10)).toBe("invalid");
    expect(byteRange("bytes=5-4", 10)).toBe("invalid");
    const response = videoBytesResponse(bytes, "video/mp4", "bytes=20-");
    expect(response.status).toBe(416);
    expect(response.headers.get("Content-Range")).toBe("bytes */10");
    const suffix = videoBytesResponse(bytes, "video/mp4", "bytes=-0");
    expect(suffix.status).toBe(416);
    expect(suffix.headers.get("Content-Range")).toBe("bytes */10");
  });

  it("streams a full body and keeps a byte view from leaking its backing buffer", async () => {
    const raw = Uint8Array.from([9, 9, 1, 2, 3, 9]);
    const view = raw.subarray(2, 5);
    const response = videoBytesResponse(view, "video/mp4", null);
    expect(response.status).toBe(200);
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Length")).toBe("3");
    expect(response.headers.get("Content-Range")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.body).toBeInstanceOf(ReadableStream);
    expect(await readBody(response)).toEqual([1, 2, 3]);
    const source = readFileSync("lib/serve-video.ts", "utf8");
    const fullBody = source.slice(source.indexOf("if (!range)"), source.indexOf("const slice"));
    expect(fullBody).toContain("streamBytes");
    expect(fullBody).not.toContain("Buffer.from");
  });

  it("streams a 206 slice and does not copy the whole buffer", async () => {
    const raw = Uint8Array.from([9, 9, 1, 2, 3, 9, 8]);
    const response = videoBytesResponse(raw, "video/mp4", "bytes=2-4");
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 2-4/7");
    expect(response.headers.get("Content-Length")).toBe("3");
    expect(response.body).toBeInstanceOf(ReadableStream);
    expect(await readBody(response)).toEqual([1, 2, 3]);
    const source = readFileSync("lib/serve-video.ts", "utf8");
    const ranged = source.slice(source.indexOf("const slice"), source.indexOf("export async function serveStoredVideo"));
    expect(ranged).toContain("streamBytes(slice)");
    expect(ranged).not.toContain("Buffer.from");
  });

  it("serves a stand-in clip as 206 when the player asks for a range", async () => {
    const ranged = new Request("https://gsr.surf/judge/media/stand-in", { headers: { Range: "bytes=0-3" } });
    const partial = await respondWithVideo("https://video.gsr.surf/demo/01", ranged, "seed");
    expect(partial.status).toBe(206);
    expect(partial.headers.get("Accept-Ranges")).toBe("bytes");
    expect(partial.headers.get("Content-Type")).toBe("video/mp4");
    expect(partial.headers.get("Content-Range")).toMatch(/^bytes 0-3\/\d+$/);
    expect(partial.headers.get("Content-Length")).toBe("4");
    expect(partial.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await partial.arrayBuffer()).byteLength).toBe(4);

    const open = new Request("https://gsr.surf/judge/media/stand-in", { headers: { Range: "bytes=0-" } });
    const rest = await respondWithVideo("https://video.gsr.surf/demo/01", open, "seed");
    expect(rest.status).toBe(206);
    const total = Number(rest.headers.get("Content-Length"));
    expect(rest.headers.get("Content-Range")).toBe(`bytes 0-${total - 1}/${total}`);

    const tail = new Request("https://gsr.surf/judge/media/stand-in", { headers: { Range: "bytes=-4" } });
    const suffix = await respondWithVideo("https://video.gsr.surf/demo/01", tail, "seed");
    expect(suffix.status).toBe(206);
    expect(suffix.headers.get("Content-Length")).toBe("4");
    expect(suffix.headers.get("Content-Range")).toMatch(/^bytes \d+-\d+\/\d+$/);

    const miss = new Request("https://gsr.surf/judge/media/stand-in", { headers: { Range: "bytes=999999-" } });
    const rejected = await respondWithVideo("https://video.gsr.surf/demo/01", miss, "seed");
    expect(rejected.status).toBe(416);
    expect(rejected.headers.get("Content-Range")).toMatch(/^bytes \*\/\d+$/);
  });
});
