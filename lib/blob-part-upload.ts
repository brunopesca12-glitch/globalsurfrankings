/**
 * WebKit (Safari, and every browser on iOS) exposes `duplex` on Request, so @vercel/blob 2.x
 * decides request streams are supported and, whenever `onUploadProgress` is passed, sends every
 * multipart part as a ReadableStream body (`duplex: "half"`). WebKit cannot send a stream body:
 * each part fails with "Load failed", the SDK retries, and the stall watchdog shows
 * "The upload stopped making progress" (staging e2e, iPhone 13 WebKit, 07/12, every run).
 *
 * On WebKit the wave is sent in plain Blob parts instead: the client token comes from the same
 * /api/video-upload route (same server checks), each part is a `File.slice()` Blob, and progress
 * is reported per finished part. No part body is ever a stream.
 */

/** Vercel Blob multipart: every part except the last must be at least 5 MB. */
export const PART_BYTES = 8 * 1024 * 1024;

/**
 * A finished 8 MB part is the progress unit on this path, so the stall window has to cover one
 * part on a slow mobile uplink (8 MB at ~150 kB/s). The streaming path keeps its 20 s window.
 */
export const PART_STALL_MS = 60_000;

/** True for WebKit engines: Safari on macOS/iOS and every iOS browser (CriOS, FxiOS, EdgiOS). */
export function sendsPartsAsBlobs(userAgent: string): boolean {
  if (!/AppleWebKit/i.test(userAgent)) return false;
  if (/(CriOS|FxiOS|EdgiOS)\//.test(userAgent)) return true;
  return !/(Chrome|Chromium|Edg|OPR|Android)\//.test(userAgent);
}

export type PartSlice = { partNumber: number; start: number; end: number };

/** Byte ranges for the parts. Never an empty part; a 0-byte file has none. */
export function partSlices(size: number, partBytes = PART_BYTES): PartSlice[] {
  const parts: PartSlice[] = [];
  for (let start = 0, n = 1; start < size; start += partBytes, n += 1) {
    parts.push({ partNumber: n, start, end: Math.min(size, start + partBytes) });
  }
  return parts;
}

type Uploader = {
  uploadPart(partNumber: number, body: Blob): Promise<{ etag: string; partNumber: number }>;
  complete(parts: { etag: string; partNumber: number }[]): Promise<{ url: string }>;
};

export type PartUploadDeps = {
  fetch: typeof fetch;
  createMultipartUploader: (
    pathname: string,
    options: { access: "private" | "public"; token: string; contentType?: string; abortSignal?: AbortSignal },
  ) => Promise<Uploader>;
};

/** Same request the SDK's `upload()` makes to get a client token (handleUpload protocol). */
async function clientToken(
  deps: PartUploadDeps,
  input: { handleUploadUrl: string; pathname: string; clientPayload: string | null; signal?: AbortSignal },
): Promise<string> {
  const res = await deps.fetch(input.handleUploadUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "blob.generate-client-token",
      payload: { pathname: input.pathname, clientPayload: input.clientPayload, multipart: true },
    }),
    signal: input.signal,
  });
  if (!res.ok) {
    let message = "Failed to retrieve the client token";
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  const { clientToken: token } = (await res.json()) as { clientToken?: string };
  if (!token) throw new Error("Failed to retrieve the client token");
  return token;
}

export async function uploadInBlobParts(
  deps: PartUploadDeps,
  input: {
    file: Blob;
    pathname: string;
    handleUploadUrl: string;
    clientPayload: string | null;
    access: "private" | "public";
    contentType: string;
    signal?: AbortSignal;
    onProgress?: (percentage: number) => void;
    partBytes?: number;
  },
): Promise<{ url: string }> {
  const token = await clientToken(deps, input);
  const uploader = await deps.createMultipartUploader(input.pathname, {
    access: input.access,
    token,
    contentType: input.contentType,
    abortSignal: input.signal,
  });
  const slices = partSlices(input.file.size, input.partBytes);
  const done: { etag: string; partNumber: number }[] = [];
  let sent = 0;
  input.onProgress?.(0);
  // One part at a time: a phone uplink gains nothing from parallel parts, and each finished part
  // is a clean progress step for the stall watchdog.
  for (const slice of slices) {
    if (input.signal?.aborted) throw new DOMException("The user aborted a request.", "AbortError");
    const part = await uploader.uploadPart(slice.partNumber, input.file.slice(slice.start, slice.end));
    done.push({ etag: part.etag, partNumber: slice.partNumber });
    sent += slice.end - slice.start;
    input.onProgress?.(input.file.size > 0 ? Math.round((sent / input.file.size) * 100) : 100);
  }
  return uploader.complete(done);
}
