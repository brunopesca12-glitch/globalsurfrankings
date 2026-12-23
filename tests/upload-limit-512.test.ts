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

describe("upload limit 2048 MB (Bruno 23/12/2026)", () => {
  it("is 2048 MB for the page, the Blob upload token and the server read-back", () => {
    expect(MAX_UPLOAD_MB).toBe(2048);
    expect(MAX_UPLOAD_BYTES).toBe(2048 * MB);
    expect(uploadCeiling(true)).toBe(2048 * MB);
    expect(uploadLimitLabel(uploadCeiling(true))).toBe("2 GB");
  });

  it("lets Bruno's ~117 MB clip and a 60 s high-bitrate 4K file through, and refuses above 2 GB", () => {
    const clip117 = 117 * MB;
    const highBitrate4k60 = 1800 * MB;
    expect(clip117 <= uploadCeiling(true)).toBe(true);
    expect(highBitrate4k60 <= uploadCeiling(true)).toBe(true);
    expect(2048 * MB <= uploadCeiling(true)).toBe(true);
    expect(2048 * MB + 1 <= uploadCeiling(true)).toBe(false);
  });

  it("says 2 GB in the refusal, in English and Portuguese", () => {
    expect(uploadTooLargeMessage(uploadCeiling(true))).toBe("That video is too large. Keep it under 2 GB.");
    expect(uploadTooLargeMessage(uploadCeiling(true), "pt")).toBe("Esse vídeo é grande demais. Mantenha abaixo de 2 GB.");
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
