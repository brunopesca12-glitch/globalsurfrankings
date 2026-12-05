import { prisma } from "@/lib/db";
import { playsAsFile } from "@/lib/playback";
import { streamPrivateBlob } from "@/lib/private-blob";
import { byteRange, entryMediaId, publicHttpUrl } from "@/lib/video-bytes";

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

/** Full bodies are streamed. A buffered function response is capped at 4.5 MB on Vercel. */
function streamBytes(bytes: Uint8Array): ReadableStream<Uint8Array> {
  const payload = new Uint8Array(bytes.byteLength);
  payload.set(bytes);
  return new ReadableStream({
    start(controller) {
      controller.enqueue(payload);
      controller.close();
    },
  });
}

export function videoBytesResponse(bytes: Uint8Array, mime: string, rangeHeader: string | null): Response {
  const range = byteRange(rangeHeader, bytes.byteLength);
  if (range === "invalid") {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${bytes.byteLength}` },
    });
  }
  if (!range) {
    return new Response(streamBytes(bytes), {
      status: 200,
      headers: videoHeaders(mime, { "Content-Length": String(bytes.byteLength) }),
    });
  }
  const slice = bytes.subarray(range.start, range.end + 1);
  return new Response(streamBytes(slice), {
    status: 206,
    headers: videoHeaders(mime, {
      "Content-Length": String(slice.byteLength),
      "Content-Range": `bytes ${range.start}-${range.end}/${bytes.byteLength}`,
    }),
  });
}

/** Rows whose video still lives in Postgres are read in slices this big (one query each). */
export const DB_VIDEO_CHUNK_BYTES = 2 * 1024 * 1024;

/**
 * A video stored in `EntryMedia.bytes` (old rows, or a send with no Blob token).
 * Never loads the whole column: the size comes from `octet_length`, and only the requested
 * range is read, with `substring` (bytea is 1-indexed), in slices pulled as the client reads.
 * A client that stops reading stops the queries, so a 2-byte probe costs one small slice, not the file.
 */
async function respondFromDatabase(
  entryId: string,
  mime: string,
  rangeHeader: string | null,
): Promise<Response | null> {
  const rows = await prisma.$queryRaw<{ size: number | null }[]>`
    SELECT octet_length("bytes")::int AS size FROM "EntryMedia" WHERE "entryId" = ${entryId}`;
  const size = rows[0]?.size ?? 0;
  if (size <= 0) return null;
  const range = byteRange(rangeHeader, size);
  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  const length = end - start + 1;
  if (!range) {
    return new Response(streamDatabaseBytes(entryId, start, end), {
      status: 200,
      headers: videoHeaders(mime, { "Content-Length": String(size) }),
    });
  }
  return new Response(streamDatabaseBytes(entryId, start, end), {
    status: 206,
    headers: videoHeaders(mime, {
      "Content-Length": String(length),
      "Content-Range": `bytes ${start}-${end}/${size}`,
    }),
  });
}

function streamDatabaseBytes(entryId: string, start: number, end: number): ReadableStream<Uint8Array> {
  let next = start;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (next > end) {
        controller.close();
        return;
      }
      const wanted = Math.min(DB_VIDEO_CHUNK_BYTES, end - next + 1);
      try {
        const rows = await prisma.$queryRaw<{ chunk: Uint8Array | null }[]>`
          SELECT substring("bytes" from ${next + 1}::int for ${wanted}::int) AS chunk
          FROM "EntryMedia" WHERE "entryId" = ${entryId}`;
        const chunk = rows[0]?.chunk;
        if (!chunk || chunk.byteLength === 0) {
          controller.error(new Error("video bytes are gone"));
          return;
        }
        next += chunk.byteLength;
        controller.enqueue(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        if (next > end) controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

/** Serves a checked video without putting its storage URL in the judge's address bar. */
export async function serveStoredVideo(videoUrl: string, rangeHeader: string | null): Promise<Response | null> {
  if (!playsAsFile(videoUrl)) return null;
  const mediaId = entryMediaId(videoUrl);
  if (mediaId) {
    // No `bytes` here: that column can hold a whole video (38 MB on staging) and every Range
    // request used to read it all. A row has either `bytes` or `blobPath`, never both.
    const media = await prisma.entryMedia.findUnique({
      where: { entryId: mediaId },
      select: { mimeType: true, blobPath: true },
    });
    if (!media) return null;
    if (media.blobPath) {
      return streamPrivateBlob(media.blobPath, media.mimeType, rangeHeader);
    }
    return respondFromDatabase(mediaId, media.mimeType, rangeHeader);
  }
  let current = videoUrl;
  try {
    for (let hop = 0; hop < 4; hop += 1) {
      const url = await publicHttpUrl(current);
      if (!url) return null;
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(25_000),
        headers: rangeHeader ? { Range: rangeHeader } : {},
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return null;
        current = new URL(location, url).toString();
        continue;
      }
      if (!response.ok && response.status !== 206) return null;
      const mime = response.headers.get("content-type") ?? "video/mp4";
      if (!mime.startsWith("video/") && !mime.startsWith("application/octet-stream")) return null;
      const headers = videoHeaders(mime.startsWith("video/") ? mime : "video/mp4");
      const length = response.headers.get("content-length");
      if (length) headers.set("Content-Length", length);
      const contentRange = response.headers.get("content-range");
      if (contentRange) headers.set("Content-Range", contentRange);
      return new Response(response.body, { status: response.status, headers });
    }
  } catch {
    return null;
  }
  return null;
}
