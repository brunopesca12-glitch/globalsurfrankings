import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ADMIN_MUTATIONS = [
  "app/actions/invite.ts",
  "app/actions/college-invites.ts",
  "app/actions/conduct.ts",
  "app/actions/judging.ts",
  "app/actions/review.ts",
  "app/actions/fresh-ballot.ts",
  "app/actions/privacy-request.ts",
  "app/actions/qa-harness.ts",
  "app/actions/profile.ts",
  "app/actions/calibration.ts",
  "app/actions/subranking-removal.ts",
  "app/api/admin/backfill-hashes/route.ts",
  "app/api/admin/re-envelope/route.ts",
  "app/admin/review/frame/[id]/route.ts",
  "app/admin/review/media/[id]/route.ts",
];

describe("admin mutations require a passkey session", () => {
  it("does not treat role ADMIN alone as enough", () => {
    for (const file of ADMIN_MUTATIONS) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/amr|requireAdminPasskey|adminSignedInWithPasskey/);
    }
  });

  it("rejects a credentials provider that authorizes from a bare user id", () => {
    const auth = readFileSync("lib/auth.ts", "utf8");
    expect(auth).toContain("consumePasskeyLoginTicket");
    expect(auth).not.toContain("credentials?.userId");
    expect(readFileSync("app/api/passkey/login/verify/route.ts", "utf8")).toContain("issuePasskeyLoginTicket");
    expect(readFileSync("app/api/passkey/login/verify/route.ts", "utf8")).not.toContain("userId: stored.userId");
  });

  it("deletes expired originals from the daily compliance job", () => {
    const compliance = readFileSync("app/api/cron/compliance/route.ts", "utf8");
    expect(compliance).toContain("purgeExpiredPrivateFootage");
    expect(readFileSync("lib/footage-purge.ts", "utf8")).toContain("retainUntil: { lte: now }");
    expect(readFileSync("app/actions/entry.ts", "utf8")).toContain("originalRetainUntil");
  });
});
