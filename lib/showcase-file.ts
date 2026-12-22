import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { forwardableRange } from "@/lib/private-blob";

/** The homepage Pool Tube. The athlete name is inside this file, not painted over it by the page. */
export const HOME_SHOWCASE_ID = "gd93proofwave1";

export const HOME_SHOWCASE_FILE = path.join(process.cwd(), "assets/showcase/home-pool-envelope.mp4");

export type FileByteSpan = { start: number; end: number };

/** One byte span for a Range the Blob helper already accepted, or null when it cannot be served. */
export function fileByteSpan(header: string, size: number): FileByteSpan | null {
  const range = forwardableRange(header);
  if (!range || size <= 0) return null;
  const suffix = /^bytes=-(\d+)$/.exec(range);
  if (suffix) {
    const length = Math.min(Number(suffix[1]), size);
    return { start: size - length, end: size - 1 };
  }
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return null;
  const start = Number(match[1]);
  if (start >= size) return null;
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  return end >= start ? { start, end } : null;
}

/** Streams the approved homepage envelope. The picture is the file as stored: never flipped or turned. */
export async function streamShowcaseFile(filePath: string, rangeHeader: string | null): Promise<Response> {
  const { size } = await stat(filePath);
  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex",
  });
  if (!rangeHeader) {
    headers.set("Content-Length", String(size));
    return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, { status: 200, headers });
  }
  const span = fileByteSpan(rangeHeader, size);
  if (!span) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Length", String(span.end - span.start + 1));
  headers.set("Content-Range", `bytes ${span.start}-${span.end}/${size}`);
  const body = Readable.toWeb(createReadStream(filePath, { start: span.start, end: span.end })) as ReadableStream;
  return new Response(body, { status: 206, headers });
}
