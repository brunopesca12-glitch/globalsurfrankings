import { describe, expect, it, vi } from "vitest";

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

describe("private original", () => {
  it("does not refuse a large file for size", async () => {
    blob.size = 512 * 1024 * 1024;
    const fetched = await fetchPrivateOriginal(url);
    expect(fetched.kind).toBe("file");
    expect(fetched.kind).not.toBe("too-big");
  });
});
