import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIRMATION_VERSION } from "@/lib/entry-confirmations";
import { TERMS_VERSION } from "@/lib/legal";
import { MAX_CLIP_SECONDS, clipLengthHint, clipTooLong, clipTooLongMessage } from "@/lib/clip-length";
import { MAX_UPLOAD_MB } from "@/lib/upload-limit";
import { ffmpegPath } from "@/lib/video-frames";

void CONFIRMATION_VERSION;

const TOKEN = "vercel_blob_rw_teststore_notasecret";
const BLOB_URL = "https://storeid.private.blob.vercel-storage.com/waves/clip-AbCdEf.mp4";

const clips: Record<string, Uint8Array> = {};
let dir = "";

function makeClip(name: string, seconds: string): Uint8Array {
  const out = path.join(dir, `${name}.mp4`);
  execFileSync(ffmpegPath(), [
    "-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=size=320x240:rate=30:duration=${seconds}`,
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out,
  ]);
  return new Uint8Array(readFileSync(out));
}

let current: Uint8Array = new Uint8Array();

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
        themes: [{ id: "theme1", slug: "pool-tube", name: "Pool Ride" }],
      })),
    },
    entry: { findMany: vi.fn(async () => []) },
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));

import { submitEntry } from "@/app/actions/entry";

function form(locale: "en" | "pt" = "en"): FormData {
  const data = new FormData();
  data.set("theme", "pool-tube");
  data.set("environment", "POOL");
  data.set("declaration", "on");
  data.set("spot", "Itacoatiara");
  data.set("blobUrl", BLOB_URL);
  data.set("locale", locale);
  return data;
}

describe("clip length cap", () => {
  it("is one constant, 60 s, and the upload size cap is 2048 MB", () => {
    expect(MAX_CLIP_SECONDS).toBe(60);
    expect(MAX_UPLOAD_MB).toBe(2048);
  });

  it("refuses only a duration that was read and is above 60 s", () => {
    expect(clipTooLong(60)).toBe(false);
    expect(clipTooLong(60.0)).toBe(false);
    expect(clipTooLong(60.5)).toBe(true);
    expect(clipTooLong(25.5)).toBe(false);
    expect(clipTooLong(null)).toBe(false);
    expect(clipTooLong(undefined)).toBe(false);
    expect(clipTooLong(Number.NaN)).toBe(false);
    expect(clipTooLong(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("states the limit in the EN and PT reason and in the upload hint", () => {
    expect(clipTooLongMessage("en")).toBe("This clip is longer than 60 s. Cut it only at the start and end of the ride and resubmit.");
    expect(clipTooLongMessage("pt")).toBe("Este clipe passa de 60 s. Corte só o início e o fim da onda e reenvie.");
    expect(clipLengthHint("en")).toContain("60 s");
    expect(clipLengthHint("pt")).toContain("60 s");
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toContain("{clipLengthHint(locale)}");
  });
});

describe("submitEntry and the 60 s clip cap", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "gsr-clip-length-"));
    clips.exact = makeClip("exact-60", "60.0");
    clips.over = makeClip("over-60-5", "60.5");
  }, 180_000);

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  beforeEach(() => {
    del.mockClear();
    put.mockClear();
    tx.entry.create.mockClear();
    tx.entryMedia.create.mockClear();
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
    auth.mockResolvedValue({ user: { id: "user1", email: "surfer@gsr.surf" } });
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock("@/lib/video-frames");
  });

  it("accepts a 60.0 s clip", async () => {
    current = clips.exact;
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalledTimes(1);
    // Pacote nº 4 instr. 3: the submission event carries the hash of the exact bytes stored as the displayed copy.
    const insert = (tx.$executeRaw.mock.calls as unknown as unknown[][]).find((call) => call[1] === "submission");
    expect(insert).toBeDefined();
    const content = JSON.parse(String(insert![2]));
    expect(createHash("sha256").update(String(insert![2])).digest("hex")).toBe(insert![3]);
    const media = (tx.entryMedia.create.mock.calls as unknown as { data: { bytes: Buffer | null } }[][])[0]?.[0];
    // Displayed copy: in Postgres (no Blob token) or the body written to Blob (entry.ts storePrivateVideo).
    const putBody = (put.mock.calls as unknown as unknown[][]).at(-1)?.[1] as Uint8Array | Buffer | undefined;
    const displayedBytes = media?.data.bytes ?? putBody;
    expect(displayedBytes).toBeTruthy();
    expect(content.displayedSha256).toBe(createHash("sha256").update(displayedBytes!).digest("hex"));
    expect(content.displayed).toBe("/media/entries/entry1");
    expect(content.originalSha256).toMatch(/^[0-9a-f]{64}$/);
  }, 180_000);

  it("refuses a 60.5 s clip with the reason in EN and PT, and creates no entry", async () => {
    current = clips.over;
    await expect(submitEntry({ error: null }, form("en"))).resolves.toEqual({
      error: "This clip is longer than 60 s. Cut it only at the start and end of the ride and resubmit.",
    });
    await expect(submitEntry({ error: null }, form("pt"))).resolves.toEqual({
      error: "Este clipe passa de 60 s. Corte só o início e o fim da onda e reenvie.",
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
    expect(tx.entryMedia.create).not.toHaveBeenCalled();
  }, 180_000);

  it("does not block on the length cap when the duration cannot be read (ffmpeg missing)", async () => {
    vi.resetModules();
    vi.doMock("@/lib/video-frames", async () => {
      const actual = await vi.importActual<typeof import("@/lib/video-frames")>("@/lib/video-frames");
      return {
        ...actual,
        sampleFrames: vi.fn(async () => {
          throw new actual.FrameSampleError("missing-ffmpeg");
        }),
      };
    });
    const { submitEntry: submit } = await import("@/app/actions/entry");
    current = clips.over;
    await expect(submit({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalledTimes(1);
  }, 120_000);
});
