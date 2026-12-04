import { get, issueSignedToken, presignUrl } from "@vercel/blob";
import { ORIGINAL_BLOB_ACCESS, isPrivateBlobUrl, privateOriginalUrlExpiry } from "@/lib/blob-access";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limit";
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
    const body = await readStream(result.stream, maxBytes);
    if (body === "too-big") return { kind: "too-big" };
    if (body === "empty" || !looksLikeVideoContainer(body)) return { kind: "unreadable" };
    const mime = result.blob.contentType.split(";")[0]?.trim().toLowerCase() || "video/mp4";
    return {
      kind: "file",
      bytes: body,
      mime: mime.startsWith("video/") ? mime : "video/mp4",
      finalUrl: raw,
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
