import { afterEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ size: 0 }));

vi.mock("@vercel/blob", () => ({
  get: async () => ({
    statusCode: 200,
    blob: { size: blob.size, contentType: "video/mp4" },
    stream: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.from([0, 0, 0, 24, 102, 116, 121, 112, 0, 0, 0, 0]));
        controller.close();
      },
    }),
  }),
  issueSignedToken: async () => ({ clientSigningToken: "", delegationToken: "" }),
  presignUrl: async () => ({ presignedUrl: "" }),
}));

import { fetchPrivateOriginal } from "@/lib/private-blob";

const url = "https://example.private.blob.vercel-storage.com/waves/a.mp4";
const previous = process.env.GSR_MAX_UPLOAD_MB;

afterEach(() => {
  if (previous === undefined) delete process.env.GSR_MAX_UPLOAD_MB;
  else process.env.GSR_MAX_UPLOAD_MB = previous;
});

describe("private original cap", () => {
  it("applies 32 MB and 128 MB from GSR_MAX_UPLOAD_MB", async () => {
    process.env.GSR_MAX_UPLOAD_MB = "32";
    blob.size = 33 * 1024 * 1024;
    expect((await fetchPrivateOriginal(url)).kind).toBe("too-big");

    process.env.GSR_MAX_UPLOAD_MB = "128";
    blob.size = 100 * 1024 * 1024;
    expect((await fetchPrivateOriginal(url)).kind).toBe("file");
  });
});