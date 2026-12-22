import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountAccess } from "@/lib/minor-privacy";
import { decideSignup } from "@/lib/age";
import { decideOAuthSignIn } from "@/lib/oauth-signin";
import { publicJudgeLabel } from "@/lib/public-log/judge-name";
import { decryptBirthDate, encryptBirthDate } from "@/lib/dob-crypto";
import { originalRetainUntil, seasonAuditClosesOn } from "@/lib/season-audit";
import { SECURITY_HEADERS } from "@/lib/security-headers";
import { adminSignedInWithPasskey } from "@/lib/admin-passkey";
import { DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";

describe("package 22 December 2026", () => {
  it("gives a minor, including under 13, the same public access as an adult", () => {
    const minor = accountAccess({
      birthIso: "2016-01-01",
      todayIso: "2026-12-22",
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(minor.publicProfile).toBe(true);
    expect(minor.publicVideo).toBe(true);
    expect(minor.follow).toBe(true);
    expect(minor.upload).toBe(true);
    const under = decideSignup({ birthIso: "2018-06-01", todayIso: "2026-12-22", email: "kid@example.com" });
    expect(under.ok).toBe(true);
    if (under.ok) expect(under.pending).toBe(false);
  });

  it("stores a guardian email for ages 13 to 17 without holding the account", () => {
    const decision = decideSignup({
      birthIso: "2011-01-01",
      todayIso: "2026-12-22",
      email: "teen@example.com",
      guardianEmail: "parent@example.com",
    });
    expect(decision.ok).toBe(true);
    if (decision.ok) {
      expect(decision.pending).toBe(false);
      expect(decision.guardianEmail).toBe("parent@example.com");
    }
  });

  it("opens a new Google account and keeps a minor judge on a code", () => {
    const created = decideOAuthSignIn({ provider: "google", email: "new@example.com", account: null, locale: "en" });
    expect(created.kind).toBe("create");
    const label = publicJudgeLabel({
      userId: "user-minor",
      slug: "kid-slug",
      name: "Kid Name",
      birthDate: new Date("2012-01-01T00:00:00.000Z"),
      signedUpMinor: true,
      on: new Date("2026-12-22T00:00:00.000Z"),
      secret: "test-secret",
    });
    expect(label.startsWith("J-")).toBe(true);
    expect(label).not.toContain("Kid");
  });

  it("encrypts a date of birth and keeps the season-audit retention", () => {
    const enc = encryptBirthDate("2012-05-04", "secret");
    expect(enc.startsWith("enc:v1:")).toBe(true);
    expect(enc).not.toContain("2012-05-04");
    expect(decryptBirthDate(enc, "secret")).toBe("2012-05-04");
    expect(seasonAuditClosesOn("2027-06-01")).toBe("2027-11-01");
    expect(originalRetainUntil(new Date("2027-06-01T00:00:00.000Z")).toISOString().startsWith("2027-11-01")).toBe(true);
  });

  it("publishes the constitution draft and the security headers", () => {
    const constitution = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(constitution).toContain("A minor has the same experience as an adult");
    expect(constitution).toContain("22 December 2026");
    expect(constitution).toContain("A judge under 18 never appears by name");
    expect(SECURITY_HEADERS.some((header) => header.key === "X-Frame-Options")).toBe(true);
    expect(readFileSync("public/.well-known/security.txt", "utf8")).toContain("privacy@gsr.surf");
    expect(DEFAULT_VERDICT_QUORUM).toBe(3);
    expect(adminSignedInWithPasskey({ user: { role: "ADMIN", amr: "passkey" } })).toBe(true);
    expect(adminSignedInWithPasskey({ user: { role: "ADMIN" } })).toBe(false);
  });

  it("removes password pages and keeps the leaderboard menu labels", () => {
    expect(readFileSync("app/forgot-password/page.tsx", "utf8")).toContain("notFound");
    expect(readFileSync("app/reset-password/page.tsx", "utf8")).toContain("notFound");
    const menu = readFileSync("components/desktop/LeaderboardMenu.tsx", "utf8");
    expect(menu).toContain("MOST SURFERS");
    expect(menu).toContain("ALL COUNTRIES A–Z");
    expect(menu).toContain("Search country");
    expect(readFileSync("app/practice/page.tsx", "utf8")).not.toContain("redirectToSignIn");
    expect(readFileSync("components/desktop/PracticeDesk.tsx", "utf8")).toContain("That was practice. Sign in to judge for real");
  });
});
