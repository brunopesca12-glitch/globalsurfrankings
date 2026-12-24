import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "@/lib/legal";
import { ffmpegPath } from "@/lib/video-frames";
import { outsideSeasonMessage } from "@/lib/footage";
import { OCEAN_NOT_IN_POOL_RIDE, refusalGoTo } from "@/lib/modality";
import { joinRefusalReasons, splitRefusalReasons } from "@/lib/refusal-reasons";
import { captureWindow, utcCalendarDay } from "@/lib/seasons";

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
vi.mock("@/lib/vision", () => ({
  waveVisionFromEnv: () => ({
    name: "test-vision",
    classify: async () => ({
      setting: "ocean",
      stance: "frontside",
      tube: "no",
      aerial: "no",
      size: "medium",
      paddleIn: "yes",
      overlay: "no",
      stillRiding: "no",
      startsMidRide: "no",
      direction: "unknown",
      offWater: "no",
      sceneChange: "no",
      stanceFoot: "unknown",
      referenceStance: "unknown",
      referenceBuild: "unknown",
      profileFit: "unknown",
      confidence: 0.95,
    }),
  }),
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
  entryKeyframe: { createMany: vi.fn(async () => ({ count: 0 })), findMany: vi.fn(async () => []) },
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
        themes: [{ id: "theme1", slug: "pool-frontside-lines", name: "Pool Frontside Lines" }],
      })),
    },
    entry: { findMany: vi.fn(async () => []) },
    athleteReferenceFrame: { findMany: vi.fn(async () => []), count: vi.fn(async () => 0), create: vi.fn(async () => ({})) },
    removedWaveFingerprint: { findMany: vi.fn(async () => []) },
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));

import { submitEntry } from "@/app/actions/entry";

function form(locale: "en" | "pt" = "en"): FormData {
  const data = new FormData();
  data.set("theme", "pool-frontside-lines");
  data.set("environment", "POOL");
  data.set("declaration", "on");
  data.set("blobUrl", BLOB_URL);
  data.set("spot", "Wavegarden");
  data.set("locale", locale);
  return data;
}

function makeClip(name: string, extra: string[] = []): string {
  const out = path.join(dir, name);
  execFileSync(ffmpegPath(), [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=320x240:rate=30:duration=4",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-map_metadata",
    "-1",
    ...extra,
    "-movflags",
    "+faststart",
    out,
  ]);
  return out;
}

describe("refusal reasons stay combined and keep their wording", () => {
  it("joins every reason once and splits them back for the form", () => {
    const date = "This video is dated outside the accepted window (1 December 2026 to 31 December 2026).";
    const modality = OCEAN_NOT_IN_POOL_RIDE.en;
    expect(joinRefusalReasons([date, modality, date])).toBe(`${date}\n${modality}`);
    expect(splitRefusalReasons(`${date}\n${modality}`)).toEqual([date, modality]);
    expect(refusalGoTo(`${date}\nThis looks like a small wave, and Overhead Beach Break takes bigger waves only. A small wave can go in Small Beach Break.`)).toBe(
      "small-beach-break",
    );
  });
});

describe("old file in the wrong modality", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "gsr-enter-refusal-"));
    clips.outside = new Uint8Array(
      readFileSync(makeClip("outside.mp4", ["-metadata", "creation_time=2025-06-01T12:00:00.000000Z"])),
    );
    clips.inside = new Uint8Array(
      readFileSync(makeClip("inside.mp4", ["-metadata", "creation_time=2026-12-10T12:00:00.000000Z"])),
    );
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

  it("shows both the date refusal and the ocean-in-pool refusal, and creates no entry", async () => {
    current = clips.outside;
    const window = captureWindow(utcCalendarDay(new Date()));
    const dateEn = outsideSeasonMessage(window, "en");
    const datePt = outsideSeasonMessage(window, "pt");
    await expect(submitEntry({ error: null }, form("en"))).resolves.toEqual({
      error: `${dateEn}\n${OCEAN_NOT_IN_POOL_RIDE.en}`,
    });
    await expect(submitEntry({ error: null }, form("pt"))).resolves.toEqual({
      error: `${datePt}\n${OCEAN_NOT_IN_POOL_RIDE.pt}`,
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
    expect(dateEn).toBe("This video is dated outside the accepted window (1 December 2026 to 31 December 2026).");
    expect(OCEAN_NOT_IN_POOL_RIDE.en).toBe("Ocean waves do not go in a Pool modality.");
  }, 120_000);

  it("still refuses an ocean wave in a pool modality when the date is inside the window", async () => {
    current = clips.inside;
    await expect(submitEntry({ error: null }, form("en"))).resolves.toEqual({
      error: OCEAN_NOT_IN_POOL_RIDE.en,
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
  }, 120_000);
});
