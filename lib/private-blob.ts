import { createWriteStream } from "node:fs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { get, head, issueSignedToken, presignUrl } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS, isPrivateBlobUrl, privateOriginalUrlExpiry } from "@/lib/blob-access";
import { blobObjectMissing } from "@/lib/blob-object";
import { fitsInFunctionTmp, MAX_UPLOAD_BYTES } from "@/lib/upload-limit";
import { looksLikeVideoContainer, type FetchedVideo } from "@/lib/video-bytes";
import { blobReadWriteToken } from "@/lib/blob-token";

async function readStream(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array | "too-big" | "empty"> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      return "too-big";
    }
    chunks.push(value);
  }
  if (total === 0) return "empty";
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Server read of a private original. A public Blob URL is refused. */
export async function fetchPrivateOriginal(raw: string, maxBytes = MAX_UPLOAD_BYTES): Promise<FetchedVideo> {
  if (!isPrivateBlobUrl(raw)) return { kind: "blocked" };
  try {
    const result = await get(raw, { access: ORIGINAL_BLOB_ACCESS, token: blobReadWriteToken() });
    if (!result || result.statusCode !== 200 || !result.stream) return { kind: "failed" };
    if (result.blob.size > maxBytes) return { kind: "too-big" };
    const mime = result.blob.contentType.split(";")[0]?.trim().toLowerCase() || "video/mp4";
    const videoMime = mime.startsWith("video/") ? mime : "video/mp4";
    if (!fitsInFunctionTmp(result.blob.size) && result.blob.size > 0) {
      const dir = await mkdtemp(path.join(tmpdir(), "gsr-intake-"));
      const filePath = path.join(dir, "wave.bin");
      await pipeline(Readable.fromWeb(result.stream as never), createWriteStream(filePath));
      const headBytes = new Uint8Array(await readFile(filePath)).subarray(0, 64);
      if (!looksLikeVideoContainer(headBytes)) return { kind: "unreadable" };
      return { kind: "file", bytes: new Uint8Array(), mime: videoMime, finalUrl: raw, filePath, size: result.blob.size };
    }
    const body = await readStream(result.stream, maxBytes);
    if (body === "too-big") return { kind: "too-big" };
    if (body === "empty" || !looksLikeVideoContainer(body)) return { kind: "unreadable" };
    return {
      kind: "file",
      bytes: body,
      mime: videoMime,
      finalUrl: raw,
      size: body.byteLength,
    };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * Short-lived read URL for a private original. Playback of the remux uses
 * `/media/entries` after the access check. This is the only way to hand out the original.
 */
export async function signPrivateBlobRead(pathname: string, now = Date.now()): Promise<string> {
  const validUntil = privateOriginalUrlExpiry(now);
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil, token: blobReadWriteToken() });
  const signed = await presignUrl(
    { clientSigningToken: token.clientSigningToken, delegationToken: token.delegationToken },
    { operation: "get", pathname, access: ORIGINAL_BLOB_ACCESS, validUntil },
  );
  return signed.presignedUrl;
}

/**
 * One stable log line when a private Blob read fails. Only the pathname (no query string, so no
 * signed URL), the step, and the error class or HTTP status are written. Never the token.
 */
export function recordBlobReadFailure(pathname: string, step: string, detail: unknown): void {
  const safePath = (pathname.split("?")[0] ?? "blob").slice(0, 200);
  const kind =
    typeof detail === "number"
      ? `status-${detail}`
      : detail instanceof Error
        ? blobObjectMissing(detail)
          ? "missing"
          : detail.name || "Error"
        : String(detail).slice(0, 40);
  console.error(`gsr-blob-read-failed step=${step} path=${safePath} kind=${kind}`);
}

function videoHeaders(mime: string, extra?: Record<string, string>): Headers {
  const headers = new Headers({
    "Content-Type": mime.startsWith("video/") ? mime : "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
  });
  if (extra) {
    for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  }
  return headers;
}

/**
 * A single Range the Blob CDN can answer as-is: `bytes=a-b`, `bytes=a-`, or `bytes=-n`.
 * Anything else (several ranges, a reversed or empty range) is answered 416 here.
 */
export function forwardableRange(header: string): string | null {
  const trimmed = header.trim();
  const suffix = /^bytes=-(\d+)$/.exec(trimmed);
  if (suffix) return Number(suffix[1]) > 0 ? trimmed : null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(trimmed);
  if (!match) return null;
  if (match[2] && Number(match[2]) < Number(match[1])) return null;
  return trimmed;
}

/** `bytes 0-99/1234` → 1234. null when the total is missing or `*`. */
export function totalFromContentRange(value: string | null): number | null {
  if (!value) return null;
  const match = /^bytes\s+(?:\d+-\d+|\*)\/(\d+)$/i.exec(value.trim());
  return match ? Number(match[1]) : null;
}

async function unsatisfiable(pathname: string, token: string): Promise<Response> {
  const meta = await head(pathname, { token }).catch(() => null);
  return new Response(null, {
    status: 416,
    headers: { "Content-Range": meta ? `bytes */${meta.size}` : "bytes */*" },
  });
}

function isRangeNotSatisfiable(error: unknown): boolean {
  return error instanceof Error && /\b416\b/.test(error.message);
}

/**
 * Streams a private Blob through an already-authorized route.
 * A Range header is forwarded as-is so the response can be 206; the total size comes from the
 * Blob's Content-Range, so a Range costs one Blob request (no extra head()). The signed URL is not returned.
 */
export async function streamPrivateBlob(
  pathname: string,
  mime: string,
  rangeHeader: string | null,
): Promise<Response | null> {
  const token = blobReadWriteToken();
  if (!token) {
    recordBlobReadFailure(pathname, "token", "no-token");
    return null;
  }
  try {
    if (!rangeHeader) {
      const result = await get(pathname, { access: ORIGINAL_BLOB_ACCESS, token });
      if (!result || result.statusCode !== 200 || !result.stream) {
        recordBlobReadFailure(pathname, "get", result?.statusCode ?? "empty");
        return null;
      }
      const length = result.headers.get("content-length") ?? String(result.blob.size);
      return new Response(result.stream, {
        status: 200,
        headers: videoHeaders(mime, { "Content-Length": length }),
      });
    }
    const range = forwardableRange(rangeHeader);
    if (!range) return await unsatisfiable(pathname, token);
    let result: Awaited<ReturnType<typeof get>>;
    try {
      result = await get(pathname, { access: ORIGINAL_BLOB_ACCESS, token, headers: { Range: range } });
    } catch (error) {
      if (isRangeNotSatisfiable(error)) return await unsatisfiable(pathname, token);
      throw error;
    }
    if (!result || result.statusCode !== 200 || !result.stream) {
      recordBlobReadFailure(pathname, "range-get", result?.statusCode ?? "empty");
      return null;
    }
    const upstreamRange = result.headers.get("content-range");
    const lengthHeader = result.headers.get("content-length");
    if (!upstreamRange || totalFromContentRange(upstreamRange) == null) {
      // The CDN sent the whole object: pass it on as a plain 200.
      return new Response(result.stream, {
        status: 200,
        headers: videoHeaders(mime, lengthHeader ? { "Content-Length": lengthHeader } : undefined),
      });
    }
    const extra: Record<string, string> = { "Content-Range": upstreamRange };
    if (lengthHeader) extra["Content-Length"] = lengthHeader;
    return new Response(result.stream, { status: 206, headers: videoHeaders(mime, extra) });
  } catch (error) {
    recordBlobReadFailure(pathname, rangeHeader ? "range" : "get", error);
    return null;
  }
}
