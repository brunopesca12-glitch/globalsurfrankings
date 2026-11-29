import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guardianConsentFields } from "@/lib/guardian";
import { TERMS_VERSION, adultTermsAcceptance, minorAcknowledgement } from "@/lib/legal";

describe("minor acknowledgement and guardian acceptance", () => {
  const now = new Date("2026-11-29T15:00:00.000Z");

  it("stores the minor checkbox as an acknowledgement, not as terms acceptance", () => {
    const row = minorAcknowledgement(now);
    expect(row).toEqual({ minorAcknowledgedAt: now });
    expect(row).not.toHaveProperty("termsAcceptedAt");
    expect(row).not.toHaveProperty("termsVersion");
  });

  it("stores an adult signup as acceptance of the current terms", () => {
    expect(adultTermsAcceptance(now)).toEqual({ termsAcceptedAt: now, termsVersion: TERMS_VERSION });
  });

  it("attributes the terms acceptance to the guardian consent record", () => {
    const row = guardianConsentFields({
      guardianEmail: "ada@example.com",
      guardianName: "Ada Lima",
      relationship: "parent",
      termsVersion: TERMS_VERSION,
      acceptedAt: now,
      ipAddress: "203.0.113.8",
      userAgent: "Browser",
    });
    expect(row).toMatchObject({
      guardianEmail: "ada@example.com",
      guardianName: "Ada Lima",
      relationship: "parent",
      termsVersion: TERMS_VERSION,
      acceptedAt: now,
      ipAddress: "203.0.113.8",
      userAgent: "Browser",
    });
  });

  it("uses the acknowledgement on both minor signup paths", () => {
    for (const file of ["app/actions/auth.ts", "app/actions/invite.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("decision.pending ? minorAcknowledgement() : adultTermsAcceptance()");
      expect(source).not.toContain("termsStamp(");
    }
    const guardian = readFileSync("app/actions/guardian.ts", "utf8");
    expect(guardian).toContain("guardianConsentFields(");
    expect(guardian).not.toContain("termsAcceptedAt:");
  });
});
