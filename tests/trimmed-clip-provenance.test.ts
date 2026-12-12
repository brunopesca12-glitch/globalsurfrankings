import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "@/lib/legal";
import { ffmpegPath } from "@/lib/video-frames";

// Bruno's camera take C0011 (29/10/2026). Not in the repo: the test runs where the footage is on the box.
const SOURCE = "/workspace/surf-2026-10-29/t_642180/C0011.MP4";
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
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));

import { submitEntry } from "@/app/actions/entry";

function form(): FormData {
  const data = new FormData();
  data.set("theme", "wave-pool");
  data.set("environment", "POOL");
  data.set("declaration", "on");
  data.set("spot", "Itacoatiara");
  data.set("blobUrl", BLOB_URL);
  return data;
}

function trimCopy(name: string, keepMetadata: boolean): Uint8Array {
  const out = path.join(dir, `${name}.mp4`);
  const meta = keepMetadata ? ["-map_metadata", "0", "-movflags", "+faststart+use_metadata_tags"] : ["-movflags", "+faststart"];
  execFileSync(ffmpegPath(), [
    "-v", "error", "-y", "-ss", "1.0", "-i", SOURCE, "-t", "7.0",
    "-map", "0:v:0", "-map", "0:a:0", "-c", "copy", ...meta, out,
  ]);
  return new Uint8Array(readFileSync(out));
}

describe.skipIf(!existsSync(SOURCE))("a -c copy trim of Bruno's camera take at submitEntry", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "gsr-trim-"));
    clips.trim = trimCopy("trim", false);
    clips.trimMeta = trimCopy("trim-meta", true);
    clips.full = new Uint8Array(readFileSync(SOURCE));
  }, 180_000);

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

  it("the plain -c copy trim goes through without a provenance refusal", async () => {
    current = clips.trim;
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalledTimes(1);
  }, 180_000);

});
