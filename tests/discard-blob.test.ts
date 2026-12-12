import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIRMATION_VERSION, DECLARATION_EN, DECLARATION_REQUIRED } from "@/lib/entry-confirmations";
import { TERMS_VERSION } from "@/lib/legal";

const TOKEN = "vercel_blob_rw_teststore_notasecret";
const BLOB_URL = "https://storeid.private.blob.vercel-storage.com/waves/clip-AbCdEf.mp4?download=1";
const PATHNAME = "waves/clip-AbCdEf.mp4";

const STORED_PATH = "entries/wave-xyz.mp4";

const del = vi.hoisted(() => vi.fn(async () => undefined));
const put = vi.hoisted(() =>
  vi.fn(async () => ({
    url: "https://storeid.private.blob.vercel-storage.com/entries/wave-xyz.mp4",
    pathname: "entries/wave-xyz.mp4",
  })),
);
const auth = vi.hoisted(() => vi.fn());
const order = vi.hoisted(() => [] as string[]);

const mp4 = new Uint8Array(16);
mp4.set([0, 0, 0, 24, 102, 116, 121, 112], 0);

vi.mock("@vercel/blob", () => ({
  del,
  put,
  get: vi.fn(async () => ({
    statusCode: 200,
    stream: new ReadableStream({
      start(controller) {
        controller.enqueue(mp4);
        controller.close();
      },
    }),
    blob: { size: mp4.byteLength, contentType: "video/mp4" },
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

vi.mock("@/lib/video-frames", () => ({
  FrameSampleError: class FrameSampleError extends Error {
    reason: string;
    constructor(reason: string) {
      super(reason);
      this.reason = reason;
    }
  },
  sampleFrames: vi.fn(async () => ({ hashes: ["h1"], jpegs: [], probeText: "" })),
}));

vi.mock("@/lib/strip-metadata", () => ({
  stripContainerMetadata: vi.fn(async () => mp4),
}));

const tx = {
  $executeRaw: vi.fn(async () => 0),
  entry: {
    count: vi.fn(async () => 0),
    findMany: vi.fn(async () => []),
    create: vi.fn(async () => {
      order.push("entry");
      return { id: "entry1", createdAt: new Date("2026-06-01T12:00:00.000Z") };
    }),
    update: vi.fn(async () => ({})),
  },
  privateFootage: {
    create: vi.fn(async () => ({})),
  },
  entryMedia: {
    create: vi.fn(async () => {
      order.push("media");
      return {};
    }),
  },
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
        themes: [{ id: "theme1", slug: "best-tube", name: "Best Tube" }],
      })),
    },
    entry: { findMany: vi.fn(async () => []) },
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));

import { submitEntry } from "@/app/actions/entry";

const saved = {
  token: process.env.BLOB_READ_WRITE_TOKEN,
  preseason: process.env.GSR_PRESEASON_ENABLED,
};

function form(): FormData {
  const data = new FormData();
  data.set("theme", "best-tube");
  data.set("environment", "OCEAN");
  data.set("declaration", "on");
  data.set("blobUrl", BLOB_URL);
  data.set("spot", "Itacoatiara");
  return data;
}

function signedIn() {
  auth.mockResolvedValue({ user: { id: "user1", email: "surfer@gsr.surf" } });
}

describe("discardBlob after submitEntry", () => {
  beforeEach(() => {
    order.length = 0;
    del.mockReset();
    del.mockImplementation(async () => {
      order.push("del");
    });
    put.mockClear();
    tx.entry.count.mockResolvedValue(0);
    tx.entry.create.mockClear();
    tx.entryMedia.create.mockClear();
    tx.privateFootage.create.mockClear();
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
    delete process.env.GSR_PRESEASON_ENABLED;
    signedIn();
  });

  afterEach(() => {
    if (saved.token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = saved.token;
    if (saved.preseason === undefined) delete process.env.GSR_PRESEASON_ENABLED;
    else process.env.GSR_PRESEASON_ENABLED = saved.preseason;
    vi.restoreAllMocks();
  });

  it("deletes the private pathname with the read-write token after the remux is stored", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith(PATHNAME, { token: TOKEN });
    expect(del).not.toHaveBeenCalledWith(STORED_PATH, expect.anything());
    expect(order).toEqual(["entry", "media", "del"]);
    expect(errorLog).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledWith(
      "entries/wave.mp4",
      expect.any(Uint8Array),
      expect.objectContaining({ access: "private", token: TOKEN, contentType: "video/mp4" }),
    );
    expect(tx.privateFootage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ bytes: null, blobPath: null }),
    });
    expect(tx.entryMedia.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entryId: "entry1",
        mimeType: "video/mp4",
        bytes: null,
        blobPath: STORED_PATH,
      }),
    });
    expect(tx.entry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        unpublishedAttested: true,
        attestationText: DECLARATION_EN,
        confirmationVersion: CONFIRMATION_VERSION,
        surferConfirmationText: DECLARATION_EN,
        unpublishedConfirmationText: DECLARATION_EN,
        ownerConfirmationText: DECLARATION_EN,
        windowConfirmationText: DECLARATION_EN,
        surferConfirmedAt: expect.any(Date),
        unpublishedConfirmedAt: expect.any(Date),
        ownerConfirmedAt: expect.any(Date),
        windowConfirmedAt: expect.any(Date),
        termsAcceptedAt: expect.any(Date),
        termsVersion: TERMS_VERSION,
        surferLicenseAt: expect.any(Date),
        surferLicenseVersion: TERMS_VERSION,
        filmerLicenseAt: null,
        filmerLicenseVersion: null,
      }),
    });
  });

  it("logs a del rejection without the query or token and still accepts the wave", async () => {
    del.mockRejectedValue(
      new Error(
        `Vercel Blob: Access denied, please provide a valid token for this resource. ${BLOB_URL} token=${TOKEN}`,
      ),
    );
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(errorLog).toHaveBeenCalledTimes(1);
    const line = errorLog.mock.calls.flat().join(" ");
    expect(line).toBe("discardBlob: access denied");
    expect(line).not.toContain("?");
    expect(line).not.toContain("download");
    expect(line).not.toContain(TOKEN);
    expect(line).not.toContain("http");
    expect(line).not.toContain("storeid");
  });

  it("deletes the original when the submit is rejected", async () => {
    auth.mockResolvedValue(null);
    del.mockRejectedValue(new Error(`oidc rejected ${BLOB_URL} ${TOKEN}`));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(submitEntry({ error: null }, form())).resolves.toEqual({
      error: "Sign in to enter a wave.",
    });
    expect(del).toHaveBeenCalledWith(PATHNAME, { token: TOKEN });
    expect(errorLog.mock.calls.flat().join(" ")).toBe("discardBlob: oidc rejected");

    errorLog.mockClear();
    del.mockClear();
    del.mockResolvedValue(undefined);
    signedIn();
    tx.entry.count.mockResolvedValue(1);
    await expect(submitEntry({ error: null }, form())).resolves.toEqual({
      error: "You already entered a wave in Best Tube this week.",
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
    expect(tx.entryMedia.create).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalledWith(PATHNAME, { token: TOKEN });
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("refuses the submission when where the wave was surfed is blank", async () => {
    const data = form();
    data.set("spot", "   ");
    data.set("surfer", "on");
    data.set("unpublished", "on");
    data.set("owner", "on");
    data.set("window", "on");
    data.set("terms", "on");
    data.set("filmer", "on");
    await expect(submitEntry({ error: null }, data)).resolves.toEqual({
      error: "Say where the wave was surfed.",
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
  });

  it("refuses the submission when the declaration box is unticked", async () => {
    const data = form();
    data.delete("declaration");
    data.set("surfer", "on");
    data.set("unpublished", "on");
    data.set("owner", "on");
    data.set("window", "on");
    data.set("terms", "on");
    data.set("filmer", "on");
    await expect(submitEntry({ error: null }, data)).resolves.toEqual({
      error: DECLARATION_REQUIRED,
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
  });
});
