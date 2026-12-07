import { afterEach, describe, expect, it, vi } from "vitest";
import { recordBlobReadFailure } from "@/lib/private-blob";

describe("Blob read failures are logged without secrets", () => {
  afterEach(() => vi.restoreAllMocks());
  it("writes the pathname without a query string and the error kind, never a token", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    recordBlobReadFailure("entries/wave-abc.mp4?token=vercel_blob_rw_SECRET", "range", new Error("boom vercel_blob_rw_SECRET"));
    recordBlobReadFailure("entries/wave-abc.mp4", "get", 403);
    const lines = spy.mock.calls.map((call) => String(call[0]));
    expect(lines[0]).toBe("gsr-blob-read-failed step=range path=entries/wave-abc.mp4 kind=Error");
    expect(lines[1]).toBe("gsr-blob-read-failed step=get path=entries/wave-abc.mp4 kind=status-403");
    expect(lines.join(" ")).not.toContain("SECRET");
  });
});
