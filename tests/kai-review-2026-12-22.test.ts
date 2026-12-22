import { describe, expect, it, vi } from "vitest";
import { encryptBirthDate } from "@/lib/dob-crypto";
import { openingJudgeBirthDate } from "@/lib/public-log/openings";
import { publicJudgeLabel } from "@/lib/public-log/judge-name";
import { seasonAuditClosesOn } from "@/lib/season-audit";
import { PRESEASON } from "@/lib/seasons";
import { purgeExpiredPrivateFootage } from "@/lib/footage-purge";
import { SECURITY_HEADERS } from "@/lib/security-headers";

vi.mock("@/lib/blob-object", () => ({
  deletePrivateBlob: vi.fn(async () => "deleted"),
  recordBlobDeleteFailure: vi.fn(),
}));

describe("Kai review 22 December 2026", () => {
  it("publishes only the code for a minor judge whose birth date is already encrypted", () => {
    if (!process.env.AUTH_SECRET && !process.env.GSR_DOB_SECRET) process.env.AUTH_SECRET = "test-dob-secret";
    const enc = encryptBirthDate("2012-05-04");
    const birthDate = openingJudgeBirthDate({
      athleteBirth: new Date("1970-01-01T00:00:00.000Z"),
      userBirth: new Date("1970-01-01T00:00:00.000Z"),
      athleteBirthEnc: enc,
      userBirthEnc: enc,
    });
    const label = publicJudgeLabel({
      userId: "minor-judge",
      slug: "kid-slug",
      name: "Kid Name",
      birthDate,
      signedUpMinor: true,
      on: new Date("2026-12-22T00:00:00.000Z"),
      secret: "review-secret",
    });
    expect(birthDate?.toISOString().slice(0, 10)).toBe("2012-05-04");
    expect(label.startsWith("J-")).toBe(true);
    expect(label).not.toContain("Kid");
    expect(label).not.toContain("kid-slug");
  });

  it("treats the encrypted placeholder as missing so a minor signup stays on a code", () => {
    const label = publicJudgeLabel({
      userId: "minor-judge",
      slug: "kid-slug",
      name: "Kid Name",
      birthDate: new Date("1970-01-01T00:00:00.000Z"),
      signedUpMinor: true,
      on: new Date("2026-12-22T00:00:00.000Z"),
      secret: "review-secret",
    });
    expect(label.startsWith("J-")).toBe(true);
    expect(label).not.toContain("Kid");
  });

  it("closes the December pre-season audit on the day after pre-season ends", () => {
    expect(PRESEASON.endsOn).toBe("2026-12-31");
    expect(seasonAuditClosesOn("2026-12-15")).toBe("2027-01-01");
  });

  it("deletes an expired private original and leaves one that is still inside retention", async () => {
    const deleted: string[] = [];
    const rows = [
      { entryId: "due", blobPath: "entries/due.mp4", retainUntil: new Date("2027-10-31T00:00:00.000Z") },
      { entryId: "later", blobPath: "entries/later.mp4", retainUntil: new Date("2027-11-02T00:00:00.000Z") },
    ];
    const db = {
      privateFootage: {
        findMany: async ({ where }: { where: { retainUntil: { lte: Date } } }) =>
          rows.filter((row) => row.retainUntil.getTime() <= where.retainUntil.lte.getTime()),
        deleteMany: async ({ where }: { where: { entryId: { in: string[] } } }) => {
          deleted.push(...where.entryId.in);
          return { count: where.entryId.in.length };
        },
      },
    };
    const removed = await purgeExpiredPrivateFootage(db as never, new Date("2027-11-01T00:00:00.000Z"));
    expect(removed).toBe(1);
    expect(deleted).toEqual(["due"]);
  });

  it("allows wave videos from the public Blob host", () => {
    const csp = SECURITY_HEADERS.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("media-src 'self' blob: https://*.public.blob.vercel-storage.com");
    expect(csp).toContain("frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com");
    expect(csp).toContain("form-action 'self'");
  });

  it("fails closed when the birth-date encryption secret is missing", () => {
    const previousAuth = process.env.AUTH_SECRET;
    const previousDob = process.env.GSR_DOB_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.GSR_DOB_SECRET;
    try {
      expect(() => encryptBirthDate("2012-05-04")).toThrow(/secret is missing/);
    } finally {
      if (previousAuth === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = previousAuth;
      if (previousDob === undefined) delete process.env.GSR_DOB_SECRET;
      else process.env.GSR_DOB_SECRET = previousDob;
    }
  });
});
