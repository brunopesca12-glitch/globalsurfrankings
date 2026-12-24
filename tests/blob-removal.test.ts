import { beforeEach, describe, expect, it, vi } from "vitest";
import { issueGuardianToken } from "@/lib/guardian";

const del = vi.hoisted(() => vi.fn(async () => undefined));
const auth = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob", () => ({
  del,
  put: vi.fn(),
  get: vi.fn(),
  head: vi.fn(),
  list: vi.fn(),
  issueSignedToken: vi.fn(),
  presignUrl: vi.fn(),
}));

const prisma = vi.hoisted(() => ({
  entry: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  user: { findUnique: vi.fn(), update: vi.fn() },
  guardianToken: { findUnique: vi.fn() },
  guardianConsent: { updateMany: vi.fn() },
  dataRequest: { create: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() },
  $transaction: vi.fn(),
  $executeRaw: vi.fn(),
  removedWaveFingerprint: { create: vi.fn(async () => ({})) },
}));

vi.mock("@/lib/db", () => ({ prisma }));

vi.mock("@/lib/auth", () => ({ auth }));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { digest: `NEXT_REDIRECT;replace;${url};307;` });
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-gsr-pathname": "/guardian/manage" }),
}));

import { revokeGuardianConsent } from "@/app/actions/guardian";
import { requestDataRights } from "@/app/actions/privacy-request";
import { removeEntry } from "@/app/actions/review";

const TOKEN_SECRET = "removal-test-secret";

describe("removal deletes the private Blob", () => {
  beforeEach(() => {
    del.mockReset();
    del.mockResolvedValue(undefined);
    auth.mockReset();
    prisma.entry.findUnique.mockReset();
    prisma.entry.findMany.mockReset();
    prisma.entry.delete.mockReset();
    prisma.entry.deleteMany.mockReset();
    prisma.user.findUnique.mockReset();
    prisma.user.update.mockReset();
    prisma.guardianToken.findUnique.mockReset();
    prisma.guardianConsent.updateMany.mockReset();
    prisma.dataRequest.create.mockReset();
    prisma.dataRequest.updateMany.mockReset();
    prisma.$transaction.mockReset();
    process.env.AUTH_SECRET = TOKEN_SECRET;
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_teststore_notasecret";
    delete process.env.GSR_MIN_AGE;
    delete process.env.RESEND_API_KEY;
  });

  it("deletes the Blob when the desk removes a wave", async () => {
    auth.mockResolvedValue({ user: { id: "admin", role: "ADMIN", amr: "passkey" } });
    prisma.entry.findUnique.mockResolvedValue({
      status: "SUBMITTED",
      videoUrl: "/media/entries/e1",
      contentSha256: "abc",
      publicSha256: "def",
      frameHashes: ["0123456789abcdef"],
      placement: null,
      media: { blobPath: "entries/play.mp4" },
      privateFootage: { blobPath: "entries/orig.mp4" },
    });
    prisma.entry.delete.mockResolvedValue({});
    const form = new FormData();
    form.set("entryId", "e1");
    await expect(removeEntry(form)).rejects.toThrow("REDIRECT /admin/review?saved=removed");
    expect(del).toHaveBeenCalledWith("entries/play.mp4", { token: process.env.BLOB_READ_WRITE_TOKEN });
    expect(del).toHaveBeenCalledWith("entries/orig.mp4", { token: process.env.BLOB_READ_WRITE_TOKEN });
    expect(prisma.entry.delete).toHaveBeenCalledWith({ where: { id: "e1" } });
  });

  it("keeps the desk row when the Blob delete fails", async () => {
    auth.mockResolvedValue({ user: { id: "admin", role: "ADMIN", amr: "passkey" } });
    prisma.entry.findUnique.mockResolvedValue({
      status: "SUBMITTED",
      videoUrl: "/media/entries/e1",
      placement: null,
      media: { blobPath: "entries/play.mp4" },
      privateFootage: null,
    });
    del.mockRejectedValue(new Error("store suspended"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const form = new FormData();
    form.set("entryId", "e1");
    await expect(removeEntry(form)).rejects.toThrow("REDIRECT /admin/review?error=blob");
    expect(errorLog.mock.calls.flat().join(" ")).toContain("gsr-blob-delete-failed entries/play.mp4");
    expect(prisma.entry.delete).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });

  it("does not delete waves or hold the account when an old guardian link tries to revoke", async () => {
    const issued = issueGuardianToken({ userId: "minor", purpose: "MANAGE", secret: TOKEN_SECRET });
    prisma.guardianToken.findUnique.mockResolvedValue({
      tokenHash: issued.tokenHash,
      userId: "minor",
      purpose: "MANAGE",
      expiresAt: issued.expiresAt,
      usedAt: null,
    });
    prisma.user.findUnique.mockResolvedValue({ id: "minor", athlete: { id: "ath" } });
    prisma.entry.findMany.mockResolvedValue([
      {
        videoUrl: "/media/entries/e1",
        media: { blobPath: "entries/minor.mp4" },
        privateFootage: { blobPath: null },
      },
    ]);
    prisma.guardianConsent.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.update.mockResolvedValue({});
    prisma.entry.deleteMany.mockResolvedValue({ count: 1 });
    const form = new FormData();
    form.set("token", issued.token);
    await expect(revokeGuardianConsent(form)).rejects.toThrow("NOT_FOUND");
    expect(del).not.toHaveBeenCalled();
    expect(prisma.entry.deleteMany).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("does not drop a minor's waves when the Blob delete fails", async () => {
    const issued = issueGuardianToken({ userId: "minor", purpose: "MANAGE", secret: TOKEN_SECRET });
    prisma.guardianToken.findUnique.mockResolvedValue({
      tokenHash: issued.tokenHash,
      userId: "minor",
      purpose: "MANAGE",
      expiresAt: issued.expiresAt,
      usedAt: null,
    });
    prisma.user.findUnique.mockResolvedValue({ id: "minor", athlete: { id: "ath" } });
    prisma.entry.findMany.mockResolvedValue([
      {
        videoUrl: "/media/entries/e1",
        media: { blobPath: "entries/minor.mp4" },
        privateFootage: null,
      },
    ]);
    del.mockRejectedValue(new Error("store suspended"));
    const form = new FormData();
    form.set("token", issued.token);
    await expect(revokeGuardianConsent(form)).rejects.toThrow("NOT_FOUND");
    expect(prisma.entry.deleteMany).not.toHaveBeenCalled();
    expect(prisma.guardianConsent.updateMany).not.toHaveBeenCalled();
  });

  it("files one open deletion request and reuses it", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "ATHLETE" } });
    prisma.user.findUnique.mockResolvedValue({ email: "a@gsr.surf", name: "Ana" });
    const create = vi.fn(async () => ({ id: "new" }));
    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        $executeRaw: async () => 0,
        dataRequest: {
          findFirst: async () => ({ id: "open" }),
          create,
        },
      }),
    );
    const form = new FormData();
    form.set("kind", "DELETION");
    form.set("note", "please delete");
    await expect(requestDataRights({ error: null, sent: false }, form)).resolves.toEqual({ error: null, sent: true });
    expect(create).not.toHaveBeenCalled();

    const created = vi.fn(async () => ({ id: "new" }));
    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        $executeRaw: async () => 0,
        dataRequest: {
          findFirst: async () => null,
          create: created,
        },
      }),
    );
    await expect(requestDataRights({ error: null, sent: false }, form)).resolves.toEqual({ error: null, sent: true });
    expect(created).toHaveBeenCalledOnce();
  });
});
