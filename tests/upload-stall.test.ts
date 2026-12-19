import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  UPLOAD_STALL_MS,
  classifyUploadFailure,
  isAbortError,
  uploadFailureMessage,
  uploadRetryLabel,
  watchUploadStall,
} from "@/lib/upload-stall";

describe("watchUploadStall", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not stall just before 20s when no progress arrives", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const watch = watchUploadStall({ onStall });
    vi.advanceTimersByTime(UPLOAD_STALL_MS - 1);
    expect(onStall).not.toHaveBeenCalled();
    watch.stop();
  });

  it("stalls at 20s when the upload stays at 0% with no progress events", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    watchUploadStall({ onStall });
    vi.advanceTimersByTime(UPLOAD_STALL_MS);
    expect(onStall).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(UPLOAD_STALL_MS);
    expect(onStall).toHaveBeenCalledTimes(1);
  });

  it("restarts the timer when progress arrives, and stalls 20s after the last update", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const watch = watchUploadStall({ onStall });
    vi.advanceTimersByTime(19_000);
    watch.recordProgress();
    vi.advanceTimersByTime(19_000);
    expect(onStall).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(onStall).toHaveBeenCalledTimes(1);
  });

  it("does not stall after stop(), even if a progress event arrives later", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const watch = watchUploadStall({ onStall });
    watch.stop();
    watch.recordProgress();
    vi.advanceTimersByTime(UPLOAD_STALL_MS * 2);
    expect(onStall).not.toHaveBeenCalled();
  });

  it("accepts a custom stall window", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    watchUploadStall({ onStall, stallMs: 5_000 });
    vi.advanceTimersByTime(4_999);
    expect(onStall).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onStall).toHaveBeenCalledTimes(1);
  });
});

describe("classifyUploadFailure", () => {
  it("labels failed fetches and network errors", () => {
    expect(classifyUploadFailure(new TypeError("Failed to fetch"))).toBe("network");
    expect(classifyUploadFailure(new TypeError("NetworkError when attempting to fetch resource."))).toBe(
      "network",
    );
    expect(classifyUploadFailure(Object.assign(new Error("load failed"), { name: "TypeError" }))).toBe(
      "network",
    );
    expect(classifyUploadFailure(Object.assign(new Error("net"), { name: "NetworkError" }))).toBe("network");
    expect(classifyUploadFailure(new Error("Network request failed"))).toBe("network");
    expect(classifyUploadFailure(new Error("ERR_INTERNET_DISCONNECTED"))).toBe("network");
  });

  it("labels timeouts", () => {
    expect(classifyUploadFailure(Object.assign(new Error("The operation timed out."), { name: "TimeoutError" }))).toBe(
      "timeout",
    );
    expect(classifyUploadFailure(new Error("Upload timed out"))).toBe("timeout");
  });

  it("falls back to generic for other errors, including aborts handled by the form", () => {
    expect(classifyUploadFailure(new Error("Sign in to upload a wave."))).toBe("generic");
    expect(classifyUploadFailure(Object.assign(new Error("The user aborted a request."), { name: "AbortError" }))).toBe(
      "generic",
    );
    expect(isAbortError(Object.assign(new Error("The operation was aborted."), { name: "AbortError" }))).toBe(
      true,
    );
    expect(isAbortError(new TypeError("Failed to fetch"))).toBe(false);
  });
});

describe("upload copy", () => {
  it("shows a retry label and a visible message in English and Portuguese", () => {
    expect(uploadRetryLabel("en")).toBe("Try again");
    expect(uploadRetryLabel("pt")).toBe("Tentar de novo");
    expect(uploadFailureMessage("stall", "en")).toMatch(/progress/i);
    expect(uploadFailureMessage("stall", "pt")).toMatch(/progresso/i);
    expect(uploadFailureMessage("network", "en")).toMatch(/connection dropped/i);
    expect(uploadFailureMessage("network", "pt")).toMatch(/conexão caiu/i);
    expect(uploadFailureMessage("timeout", "en")).toMatch(/timed out/i);
    expect(uploadFailureMessage("timeout", "pt")).toMatch(/estourou o tempo/i);
    expect(uploadFailureMessage("generic", "en")).toBe("The upload did not finish. Try the file again.");
    expect(uploadFailureMessage("generic", "pt")).toBe("O envio não terminou. Tente o arquivo de novo.");
  });
});

describe("EntryForm upload wiring", () => {
  it("aborts a stalled or failed client upload and only then posts the Blob url", () => {
    const form = readFileSync("components/Forms.tsx", "utf8");
    const entry = form.slice(form.indexOf("export function EntryForm"));
    expect(entry).toContain("watchUploadStall");
    expect(entry).toContain("abortSignal: controller.signal");
    expect(entry).toContain('failUpload("stall")');
    expect(entry).toContain("classifyUploadFailure");
    expect(entry).toContain("uploadRetryLabel(locale)");
    expect(form).toContain('role="alert"');
    const note = form.slice(form.indexOf("function ErrorNote"), form.indexOf("function useSubmitLock"));
    expect(note).toContain('role="alert"');
    expect(entry).toContain('data.set("blobUrl", blob.url)');
    expect(entry.indexOf("await upload(")).toBeLessThan(entry.indexOf('data.set("blobUrl", blob.url)'));
    const posted = entry.slice(entry.indexOf('data.set("blobUrl", blob.url)'));
    expect(posted.indexOf('data.set("blobUrl", blob.url)')).toBeLessThan(posted.indexOf("action(data)"));
  });
});
