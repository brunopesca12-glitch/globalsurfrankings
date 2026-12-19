import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "@/lib/legal";
import { ffmpegPath } from "@/lib/video-frames";
import {
  LEGACY_MISSING_METADATA_NOTE,
  MISSING_METADATA_NOTE,
  dateMissingFlag,
  isDateMissingNote,
  outsideSeasonMessage,
} from "@/lib/footage";
import { MISSING_DATE_ETHICS_NOTE } from "@/lib/ethics-alert";
import { SEASON_BAN_REMINDER_EN, SEASON_BAN_REMINDER_PT } from "@/lib/entry-confirmations";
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
      setting: "pool",
      stance: "unknown",
      tube: "unknown",
      aerial: "unknown",
      size: "unknown",
      paddleIn: "unknown",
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

describe("desk flag for a wave whose file has no capture date", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "gsr-date-missing-"));
    clips.noDate = new Uint8Array(readFileSync(makeClip("no-date.mp4")));
    clips.outside = new Uint8Array(
      readFileSync(
        makeClip("outside.mp4", ["-metadata", "creation_time=2025-06-01T12:00:00.000000Z"]),
      ),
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

  it("keeps the wave CLEAR with an ethics alert, storing the missing-date note", async () => {
    current = clips.noDate;
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalledTimes(1);
    const data = (tx.entry.create.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
    expect(data.ethicsAlert).toBe(true);
    expect(data.ethicsNote).toBe(MISSING_DATE_ETHICS_NOTE);
    expect(data.metadataNote).toBe(MISSING_METADATA_NOTE);
    expect(data.reviewStatus).toBe("CLEAR");
    expect(data.capturedAt ?? null).toBeNull();
    expect(MISSING_METADATA_NOTE).toBe("No capture date in file metadata — athlete attested current season");
  }, 120_000);

  it("refuses a file whose capture date sits outside the current season window", async () => {
    current = clips.outside;
    const window = captureWindow(utcCalendarDay(new Date()));
    await expect(submitEntry({ error: null }, form())).resolves.toEqual({
      error: outsideSeasonMessage(window, "en"),
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
  }, 120_000);

  it("turns the stored note into the desk flag in EN and PT", () => {
    expect(isDateMissingNote(MISSING_METADATA_NOTE)).toBe(true);
    expect(isDateMissingNote(LEGACY_MISSING_METADATA_NOTE)).toBe(true);
    expect(isDateMissingNote("")).toBe(false);
    expect(isDateMissingNote(null)).toBe(false);
    expect(dateMissingFlag("en")).toBe("Date missing — athlete attested current season");
    expect(dateMissingFlag("pt")).toBe("Data ausente — atleta declarou a temporada corrente");
    const desk = readFileSync("app/admin/review/page.tsx", "utf8");
    expect(desk).toContain('data-testid="date-missing-flag"');
    expect(desk).toContain("dateMissingFlag(locale)");
    expect(desk).toContain("enters judging with an ethics alert");
    expect(desk).not.toContain("The desk will check that it belongs to this season");
  });

  it("states the current-season attestation and the one-year ban on /enter and the upload form", () => {
    expect(SEASON_BAN_REMINDER_EN).toContain("current season");
    expect(SEASON_BAN_REMINDER_EN).toContain("one-year ban");
    expect(SEASON_BAN_REMINDER_PT).toContain("temporada corrente");
    expect(SEASON_BAN_REMINDER_PT).toContain("banimento de um ano");
    expect(readFileSync("app/enter/page.tsx", "utf8")).toContain("seasonBanReminder(locale)");
    expect(readFileSync("components/Forms.tsx", "utf8")).toContain("seasonBanReminder(locale)");
    expect(readFileSync("app/rules/page.tsx", "utf8")).toContain("If the file has no capture date, the wave still enters judging");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain("Se o arquivo não tiver data de captura, a onda ainda entra no julgamento");
    for (const file of ["app/enter/page.tsx", "components/Forms.tsx", "app/rules/page.tsx", "app/admin/review/page.tsx"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/i);
    }
  });
});
