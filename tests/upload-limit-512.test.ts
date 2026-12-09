import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
  uploadCeiling,
  uploadLimitLabel,
  uploadTooLargeMessage,
} from "@/lib/upload-limit";

const MB = 1024 * 1024;

describe("upload limit 512 MB (Bruno 09/12 10:28)", () => {
  it("is 512 MB for the page, the Blob upload token and the server read-back", () => {
    expect(MAX_UPLOAD_MB).toBe(512);
    expect(MAX_UPLOAD_BYTES).toBe(512 * MB);
    expect(uploadCeiling(true)).toBe(512 * MB);
    expect(uploadLimitLabel(uploadCeiling(true))).toBe("512 MB");
  });

  it("lets Bruno's ~117 MB clip through and still refuses above 512 MB", () => {
    const clip117 = 117 * MB;
    expect(clip117 <= uploadCeiling(true)).toBe(true);
    expect(512 * MB <= uploadCeiling(true)).toBe(true);
    expect(512 * MB + 1 <= uploadCeiling(true)).toBe(false);
  });

  it("says 512 MB in the refusal, in English and Portuguese", () => {
    expect(uploadTooLargeMessage(uploadCeiling(true))).toBe("That video is too large. Keep it under 512 MB.");
    expect(uploadTooLargeMessage(uploadCeiling(true), "pt")).toBe("Esse vídeo é grande demais. Mantenha abaixo de 512 MB.");
  });

  it("the Blob client-token route uses the shared constant", () => {
    const route = readFileSync("app/api/video-upload/route.ts", "utf8");
    expect(route).toMatch(/import \{ MAX_UPLOAD_BYTES \} from "@\/lib\/upload-limit"/);
    expect(route).toMatch(/maximumSizeInBytes: MAX_UPLOAD_BYTES/);
  });

  it("the entry form shows the shared ceiling", () => {
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toMatch(/const uploadLimit = uploadCeiling\(blobUpload\)/);
    expect(form).toMatch(/uploadLimitLabel\(uploadLimit\)/);
  });
});
