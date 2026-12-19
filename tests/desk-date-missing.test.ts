import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "@/lib/legal";
import { ffmpegPath } from "@/lib/video-frames";
import { MISSING_METADATA_NOTE, dateMissingFlag, isDateMissingNote } from "@/lib/footage";

const TOKEN = "vercel_blob_rw_teststore_notasecret";
const BLOB_URL = "https://storeid.private.blob.vercel-storage.com/waves/clip-AbCdEf.mp4";

let dir = "";
let current: Uint8Array = new Uint8Array();
const clips: Record<string, Uint8Array> = {};

const del = vi.hoisted(() => vi.fn(async () => undefined));
const put = vi.hoisted(() =>
  vi.fn(async () => ({
    url: "https://storeid.private.blob.vercel-storage.com/entries/wave-xyz.mp4",
    pathname: "entries/wave-xyz.mp4",
  })),
);
const auth = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob", () => ({
  del,
  put,
  get: vi.fn(async () => ({
    statusCode: 200,
    stream: new ReadableStream({
      start(controller) {
        controller.enqueue(current);
        controller.close();
      },
    }),
    blob: { size: current.byteLength, contentType: "video/mp4" },
  })),
  issueSignedToken: vi.fn(),
  presignUrl: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const tx = {
  $executeRaw: vi.fn(async () => 0),
  entry: {
    count: vi.fn(async () => 0),
    findMany: vi.fn(async () => []),
    create: vi.fn(async () => ({ id: "entry1", createdAt: new Date("2026-06-01T12:00:00.000Z") })),
    update: vi.fn(async () => ({})),
  },
  privateFootage: { create: vi.fn(async () => ({})) },
  entryMedia: { create: vi.fn(async () => ({})) },
  user: { update: vi.fn(async () => ({})) },
  entryKeyframe: { createMany: vi.fn(async () => ({ count: 0 })) },
};

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async () => ({
        bannedAt: null,
        suspendedAt: null,
        accountStatus: "ACTIVE",
        signedUpMinor: false,
        publicOptIn: true,
        termsVersion: TERMS_VERSION,
      })),
    },
    athlete: {
      findUnique: vi.fn(async () => ({
        id: "athlete1",
        userId: "user1",
        birthDate: new Date("1990-06-15T00:00:00.000Z"),
        sex: "M",
      })),
    },
    season: {
      findUnique: vi.fn(async () => ({
        id: "season1",
        vintage: 2026,
        ageAsOf: new Date("2026-12-31T00:00:00.000Z"),
        themes: [{ id: "theme1", slug: "wave-pool", name: "Pool Ride" }],
      })),
    },
    entry: { findMany: vi.fn(async () => []) },
    athleteReferenceFrame: { findMany: vi.fn(async () => []), count: vi.fn(async () => 0), create: vi.fn(async () => ({})) },
    removedWaveFingerprint: { findMany: vi.fn(async () => []) },
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));

import { submitEntry } from "@/app/actions/entry";

function form(): FormData {
  const data = new FormData();
  data.set("theme", "wave-pool");
  data.set("environment", "POOL");
  data.set("declaration", "on");
  data.set("blobUrl", BLOB_URL);
  data.set("spot", "Itacoatiara");
  return data;
}


describe("desk flag for a wave whose file has no capture date", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "gsr-date-missing-"));
    const out = path.join(dir, "no-date.mp4");
    execFileSync(ffmpegPath(), [
      "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=30:duration=4",
      "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-map_metadata", "-1", "-movflags", "+faststart", out,
    ]);
    clips.noDate = new Uint8Array(readFileSync(out));
  }, 120_000);

  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  beforeEach(() => {
    tx.entry.create.mockClear();
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
    auth.mockResolvedValue({ user: { id: "user1", email: "surfer@gsr.surf" } });
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("keeps the wave CLEAR with an ethics alert, storing the missing-date note", async () => {
    current = clips.noDate;
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalledTimes(1);
    const data = (tx.entry.create.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
    expect(data.ethicsAlert).toBe(true);
    expect(data.metadataNote).toBe(MISSING_METADATA_NOTE);
    expect(data.reviewStatus).not.toBeUndefined();
    expect(data.capturedAt ?? null).toBeNull();
  }, 120_000);

  it("turns the stored note into the desk flag in EN and PT", () => {
    expect(isDateMissingNote(MISSING_METADATA_NOTE)).toBe(true);
    expect(isDateMissingNote("")).toBe(false);
    expect(isDateMissingNote(null)).toBe(false);
    expect(dateMissingFlag("en")).toBe("Date missing — check the season");
    expect(dateMissingFlag("pt")).toBe("Data ausente — confira a temporada");
    const desk = readFileSync("app/admin/review/page.tsx", "utf8");
    expect(desk).toContain('data-testid="date-missing-flag"');
    expect(desk).toContain("dateMissingFlag(locale)");
  });
});
