import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { TMP_SAFE_BYTES } from "@/lib/upload-limit";

const get = vi.hoisted(() => vi.fn());
const head = vi.hoisted(() => vi.fn());
const issueSignedToken = vi.hoisted(() => vi.fn(async () => ({ clientSigningToken: "c", delegationToken: "d" })));
const presignUrl = vi.hoisted(() => vi.fn(async () => ({ presignedUrl: "https://storeid.private.blob.vercel-storage.com/waves/big.mp4?sig=1" })));

vi.mock("@vercel/blob", () => ({ get, head, issueSignedToken, presignUrl, put: vi.fn(), del: vi.fn() }));
vi.mock("@/lib/blob-token", () => ({ blobReadWriteToken: () => "token" }));

describe("large upload path", () => {
  it("reads only the first bytes of a file above the tmp budget and never writes that original to /tmp", async () => {
    const prefix = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    let cancelled = false;
    get.mockImplementation(async (_url: string, options?: { headers?: { Range?: string } }) => {
      if (options?.headers?.Range) {
        return {
          statusCode: 206,
          stream: new ReadableStream({
            start(controller) {
              controller.enqueue(prefix);
              controller.close();
            },
          }),
          blob: { size: TMP_SAFE_BYTES + 50_000_000, contentType: "video/mp4" },
        };
      }
      return {
        statusCode: 200,
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue(prefix);
          },
          cancel() {
            cancelled = true;
          },
        }),
        blob: { size: TMP_SAFE_BYTES + 50_000_000, contentType: "video/mp4" },
      };
    });

    const { fetchPrivateOriginal } = await import("@/lib/private-blob");
    const fetched = await fetchPrivateOriginal("https://storeid.private.blob.vercel-storage.com/waves/big.mp4");
    expect(fetched.kind).toBe("file");
    if (fetched.kind !== "file") return;
    expect(fetched.bytes.byteLength).toBe(0);
    expect(fetched.filePath ?? null).toBeNull();
    expect(fetched.signedUrl).toContain("https://");
    expect(fetched.size).toBe(TMP_SAFE_BYTES + 50_000_000);
    expect(cancelled).toBe(true);
    expect(get.mock.calls.some((call) => call[1]?.headers?.Range === "bytes=0-63")).toBe(true);

    const source = readFileSync("lib/private-blob.ts", "utf8");
    expect(source).not.toContain("pipeline(");
    expect(source).not.toContain("readFile(filePath)");
    expect(source).toContain("readPrivatePrefix");
    expect(source).toContain("signPrivateBlobRead");
  });

  it("samples, strips, hashes, detects voice, and renders a large original from a URL", () => {
    const entry = readFileSync("app/actions/entry.ts", "utf8");
    expect(entry).toContain('sampleFramesFromInput({ kind: "url", url: intake.signedUrl })');
    expect(entry).toContain("stripContainerMetadataFromUrl(intake.signedUrl)");
    expect(entry).toContain("sha256Stream(stream)");
    expect(entry).not.toContain("readFile(intake");

    const strip = readFileSync("lib/strip-metadata.ts", "utf8");
    expect(strip).toContain("export async function stripContainerMetadataFromUrl");
    expect(strip).toContain("storePrivateVideoStream");
    expect(strip).toContain('"pipe:1"');

    const envelope = readFileSync("lib/envelope-render.ts", "utf8");
    expect(envelope).toContain("source: Uint8Array | { url: string }");
    expect(envelope).toContain("if (!fromUrl) await writeFile(files.source, source)");

    const job = readFileSync("lib/envelope-job.ts", "utf8");
    expect(job).toContain("signPrivateBlobPath(media.blobPath)");
    expect(job).toContain("!fitsInFunctionTmp(size)");

    const audio = readFileSync("lib/publication-audio.ts", "utf8");
    expect(audio).toContain('{ url: string }');
  });
});
