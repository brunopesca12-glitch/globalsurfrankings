import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUARDIAN_VIDEO_LICENSE_VERSION, guardianLicenseCoversEntry } from "@/lib/guardian";
import { TERMS_VERSION, adultTermsAcceptance, termsCoverEntry } from "@/lib/legal";
import { copy } from "@/lib/i18n";

const PREVIOUS_TERMS_VERSION = "2026-12-04";
const TOKEN = "vercel_blob_rw_teststore_notasecret";
const BLOB_URL = "https://storeid.private.blob.vercel-storage.com/waves/clip-AbCdEf.mp4?download=1";

const auth = vi.hoisted(() => vi.fn());
const userUpdate = vi.hoisted(() => vi.fn(async (_args?: { data?: { termsVersion: string; termsAcceptedAt: Date } }) => ({})));

const mp4 = new Uint8Array(16);
mp4.set([0, 0, 0, 24, 102, 116, 121, 112], 0);

const account = vi.hoisted(() => ({
  current: {
    bannedAt: null as Date | null,
    suspendedAt: null as Date | null,
    accountStatus: "ACTIVE",
    signedUpMinor: false,
    publicOptIn: true,
    termsVersion: "2026-12-04" as string | null,
    termsAcceptedAt: new Date("2026-12-04T12:00:00.000Z") as Date | null,
    birthDate: new Date("1990-06-15T00:00:00.000Z") as Date | null,
    athlete: { birthDate: new Date("1990-06-15T00:00:00.000Z") },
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

vi.mock("@vercel/blob", () => ({
  del: vi.fn(async () => undefined),
  put: vi.fn(async () => ({
    url: "https://storeid.private.blob.vercel-storage.com/entries/wave-xyz.mp4",
    pathname: "entries/wave-xyz.mp4",
  })),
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

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async () => account.current),
      update: userUpdate,
    },
    athlete: {
      findUnique: vi.fn(async () => ({
        id: "athlete1",
        userId: "user1",
        birthDate: new Date("1990-06-15T00:00:00.000Z"),
        sex: "M",
      })),
    },
    guardianConsent: {
      findFirst: vi.fn(async () => ({ licenseVersion: "2026-12-04" })),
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
import { acceptCurrentTerms } from "@/app/actions/terms";
import { prisma } from "@/lib/db";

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

function acceptForm(locale = "en"): FormData {
  const data = new FormData();
  data.set("locale", locale);
  data.set("terms", "on");
  return data;
}

function signedIn() {
  auth.mockResolvedValue({ user: { id: "user1", email: "surfer@gsr.surf" } });
}

function resetAdult(termsVersion: string | null) {
  account.current = {
    bannedAt: null,
    suspendedAt: null,
    accountStatus: "ACTIVE",
    signedUpMinor: false,
    publicOptIn: true,
    termsVersion,
    termsAcceptedAt: termsVersion ? new Date("2026-12-04T12:00:00.000Z") : null,
    birthDate: new Date("1990-06-15T00:00:00.000Z"),
    athlete: { birthDate: new Date("1990-06-15T00:00:00.000Z") },
  };
  vi.mocked(prisma.athlete.findUnique).mockResolvedValue({
    id: "athlete1",
    userId: "user1",
    birthDate: new Date("1990-06-15T00:00:00.000Z"),
    sex: "M",
  } as Awaited<ReturnType<typeof prisma.athlete.findUnique>>);
}

describe("termsCoverEntry and published versions", () => {
  it("treats only the current TERMS_VERSION as covering an adult entry", () => {
    expect(TERMS_VERSION).toBe("2026-12-05");
    expect(termsCoverEntry(TERMS_VERSION)).toBe(true);
    expect(termsCoverEntry(PREVIOUS_TERMS_VERSION)).toBe(false);
    expect(termsCoverEntry(null)).toBe(false);
    expect(termsCoverEntry(undefined)).toBe(false);
    expect(adultTermsAcceptance(new Date("2026-12-05T18:00:00.000Z"))).toEqual({
      termsAcceptedAt: new Date("2026-12-05T18:00:00.000Z"),
      termsVersion: TERMS_VERSION,
    });
  });

  it("keeps the guardian video license on its own constant, not TERMS_VERSION", () => {
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).toBe(PREVIOUS_TERMS_VERSION);
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).not.toBe(TERMS_VERSION);
    expect(guardianLicenseCoversEntry(GUARDIAN_VIDEO_LICENSE_VERSION)).toBe(true);
    expect(guardianLicenseCoversEntry(TERMS_VERSION)).toBe(false);
  });

  it("wires the adult re-accept prompt, the accept action, and the submit gate", () => {
    const legal = readFileSync("lib/legal.ts", "utf8");
    const entry = readFileSync("app/actions/entry.ts", "utf8");
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    const action = readFileSync("app/actions/terms.ts", "utf8");
    expect(legal).toContain('export const TERMS_VERSION = "2026-12-05"');
    expect(legal).toContain("surferLicenseVersion: TERMS_VERSION");
    expect(entry).toContain("if (!guardianLicenseCoversEntry(consent?.licenseVersion)) return stop(copy(locale).licenseReaccept);");
    expect(entry).toContain("} else if (!termsCoverEntry(account?.termsVersion)) {");
    expect(entry).toContain("return stop(copy(locale).termsReaccept);");
    expect(enter).toContain("const needsTermsReaccept = !minorEntrant && !termsCoverEntry(account.termsVersion);");
    expect(enter).toContain("<TermsReacceptForm locale={locale} />");
    expect(action).toContain("data: adultTermsAcceptance()");
    expect(action).toContain('redirect(keepPtPath("/enter", locale))');
  });
});

describe("existing adult re-accepts before submit", () => {
  beforeEach(() => {
    userUpdate.mockReset();
    userUpdate.mockImplementation(async (args?: { data?: { termsVersion: string; termsAcceptedAt: Date } }) => {
      const data = args?.data;
      if (data) {
        account.current.termsVersion = data.termsVersion;
        account.current.termsAcceptedAt = data.termsAcceptedAt;
      }
      return account.current;
    });
    tx.entry.count.mockResolvedValue(0);
    tx.entry.create.mockClear();
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
    delete process.env.GSR_PRESEASON_ENABLED;
    signedIn();
    resetAdult(PREVIOUS_TERMS_VERSION);
  });

  afterEach(() => {
    if (saved.token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = saved.token;
    if (saved.preseason === undefined) delete process.env.GSR_PRESEASON_ENABLED;
    else process.env.GSR_PRESEASON_ENABLED = saved.preseason;
  });

  it("blocks submit with the re-accept prompt, records acceptance, then lets submit through", async () => {
    await expect(submitEntry({ error: null }, form())).resolves.toEqual({
      error: copy("en").termsReaccept,
    });
    expect(tx.entry.create).not.toHaveBeenCalled();
    expect(userUpdate).not.toHaveBeenCalled();

    const unticked = acceptForm();
    unticked.delete("terms");
    await expect(acceptCurrentTerms({ error: null }, unticked)).resolves.toEqual({
      error: copy("en").signupTerms,
    });
    expect(account.current.termsVersion).toBe(PREVIOUS_TERMS_VERSION);

    await expect(acceptCurrentTerms({ error: null }, acceptForm())).rejects.toThrow("REDIRECT /enter");
    expect(userUpdate).toHaveBeenCalledWith({
      where: { id: "user1" },
      data: { termsAcceptedAt: expect.any(Date), termsVersion: TERMS_VERSION },
    });
    expect(account.current.termsVersion).toBe(TERMS_VERSION);

    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(tx.entry.create).toHaveBeenCalled();
  });

  it("lets a new user who already accepted the current Terms submit without re-accepting", async () => {
    resetAdult(TERMS_VERSION);
    await expect(submitEntry({ error: null }, form())).rejects.toThrow("REDIRECT /my-waves");
    expect(userUpdate).not.toHaveBeenCalled();
    expect(tx.entry.create).toHaveBeenCalled();
  });

  it("does not ask a minor to re-accept on the account; the guardian license stays on GUARDIAN_VIDEO_LICENSE_VERSION", async () => {
    account.current = {
      bannedAt: null,
      suspendedAt: null,
      accountStatus: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
      termsVersion: null,
      termsAcceptedAt: null,
      birthDate: new Date("2010-06-15T00:00:00.000Z"),
      athlete: { birthDate: new Date("2010-06-15T00:00:00.000Z") },
    };
    vi.mocked(prisma.athlete.findUnique).mockResolvedValue({
      id: "athlete1",
      userId: "user1",
      birthDate: new Date("2010-06-15T00:00:00.000Z"),
      sex: "M",
    } as Awaited<ReturnType<typeof prisma.athlete.findUnique>>);
    vi.mocked(prisma.guardianConsent.findFirst).mockResolvedValue({
      licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
    } as Awaited<ReturnType<typeof prisma.guardianConsent.findFirst>>);

    await expect(acceptCurrentTerms({ error: null }, acceptForm())).resolves.toEqual({
      error: "Your guardian accepts the Terms for this account.",
    });
    expect(userUpdate).not.toHaveBeenCalled();

    // Submit is not blocked by User.termsVersion. It may still require the
    // private-upload confirmation, which is outside this terms flow.
    const result = await submitEntry({ error: null }, form());
    expect(result.error).not.toBe(copy("en").termsReaccept);
    expect(result.error).not.toBeUndefined();
  });
});
