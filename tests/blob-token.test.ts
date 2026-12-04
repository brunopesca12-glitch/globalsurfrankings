import { describe, expect, it } from "vitest";
import { blobReadWriteToken } from "@/lib/blob-token";

describe("blobReadWriteToken", () => {
  it("prefers the staging token when it is set", () => {
    expect(blobReadWriteToken({ STAGING_BLOB_READ_WRITE_TOKEN: " s ", BLOB_READ_WRITE_TOKEN: "p" })).toBe("s");
  });
  it("falls back to BLOB_READ_WRITE_TOKEN when the staging token is missing or blank", () => {
    expect(blobReadWriteToken({ BLOB_READ_WRITE_TOKEN: "p" })).toBe("p");
    expect(blobReadWriteToken({ STAGING_BLOB_READ_WRITE_TOKEN: "  ", BLOB_READ_WRITE_TOKEN: "p" })).toBe("p");
  });
  it("returns undefined when neither is set", () => {
    expect(blobReadWriteToken({})).toBeUndefined();
  });
});
