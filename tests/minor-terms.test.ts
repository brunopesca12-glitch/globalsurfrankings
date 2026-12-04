import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guardianConsentFields } from "@/lib/guardian";
import { copy } from "@/lib/i18n";
import { GUARDIAN_VIDEO_LICENSE, GUARDIAN_VIDEO_LICENSE_VERSION } from "@/lib/guardian";
import { MINOR_ENTRY_ACK_EN, MINOR_ENTRY_ACK_PT, MINOR_FILMER_FACT_EN, MINOR_FILMER_FACT_PT, MINOR_SURFER_FACT_EN, MINOR_SURFER_FACT_PT, TERMS_VERSION, adultTermsAcceptance, entryFactStamp, entryLegalStamp, minorAcknowledgement } from "@/lib/legal";
import { athleteAccess, entryMediaAudience, openGraphForPrivate, surfaceIsOpen } from "@/lib/minor-privacy";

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
      licenseText: GUARDIAN_VIDEO_LICENSE,
      licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
    });
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).toBe("2026-12-04");
    expect(TERMS_VERSION).toBe("2026-12-04");
    expect(row.licenseText).not.toMatch(/display, rank, and promote/i);
    expect(row.licenseText.toLowerCase()).toContain("judging and ranking");
    expect(row.licenseText.toLowerCase()).toContain("does not include public display");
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

  it("records an adult submission as acceptance on the entry and the account", () => {
    const stamp = entryLegalStamp(false, now);
    expect(stamp.entry).toEqual({ termsAcceptedAt: now, termsVersion: TERMS_VERSION });
    expect(stamp.user).toEqual({ termsAcceptedAt: now, termsVersion: TERMS_VERSION });
  });

  it("records a minor submission as an acknowledgement on the entry only", () => {
    const stamp = entryLegalStamp(true, now);
    expect(stamp.entry).toEqual({ minorAcknowledgedAt: now });
    expect(stamp.entry).not.toHaveProperty("termsAcceptedAt");
    expect(stamp.entry).not.toHaveProperty("termsVersion");
    expect(stamp.user).toBeNull();
  });

  it("keeps entry.ts from writing terms acceptance onto a minor account", () => {
    const source = readFileSync("app/actions/entry.ts", "utf8");
    expect(source).toContain("entryLegalStamp(minorEntrant, now)");
    expect(source).toContain("if (legal.user)");
    expect(source).not.toContain("termsStamp(");
    expect(source).not.toMatch(/termsAcceptedAt:\s*accepted/);
    const form = readFileSync("components/Forms.tsx", "utf8");
    const entry = form.slice(form.indexOf("function DeclarationBox"), form.indexOf("export function ForgotPasswordForm"));
    expect(entry).toContain('name="declaration"');
    expect(entry).not.toContain("t.minorEntryAck");
    expect(entry).not.toContain("t.agreeTerms");
    expect(copy("en").declaration).toContain("I accept the Terms and Rules.");
    expect(copy("pt").declaration).toContain("Aceito os Termos e as Regras.");
    expect(copy("en").declarationMinor).toBe("I declare that I am the surfer riding this wave, I hold the rights to this footage, the wave was ridden during the current season, and the footage is unpublished. I have read the Terms and Rules.");
    expect(copy("pt").declarationMinor).toBe("Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens, a onda foi surfada na temporada corrente e as imagens são inéditas. Li os Termos e Regras.");
    expect(source).toContain("declarationText(locale, minorEntrant)");
    expect(readFileSync("lib/legal.ts", "utf8")).toContain("minorAcknowledgedAt: now");
    expect(copy("en").minorEntryAck).toBe(MINOR_ENTRY_ACK_EN);
    expect(copy("pt").minorEntryAck).toBe(MINOR_ENTRY_ACK_PT);
  });

  it("stores an adult's video ticks as a license and a minor's ticks as facts", () => {
    const adult = entryFactStamp(false, now);
    expect(adult.surferLicenseAt).toEqual(now);
    expect(adult.surferLicenseVersion).toBe(TERMS_VERSION);
    expect(adult.filmerLicenseAt).toBeNull();
    expect(adult.filmerLicenseVersion).toBeNull();
    expect(adult).not.toHaveProperty("surferAcknowledgedAt");

    const minor = entryFactStamp(true, now);
    expect(minor).toEqual({
      surferAcknowledgedAt: now,
      filmerAcknowledgedAt: null,
      surferLicenseAt: null,
      surferLicenseVersion: null,
      filmerLicenseAt: null,
      filmerLicenseVersion: null,
    });
    const source = readFileSync("app/actions/entry.ts", "utf8");
    expect(source).toContain("entryFactStamp(minorEntrant, now)");
    expect(source).not.toContain("surferLicenseAt: now");
    expect(readFileSync("app/actions/guardian.ts", "utf8")).toContain('"license"');
    expect(copy("en").minorSurferFact).toBe(MINOR_SURFER_FACT_EN);
    expect(copy("en").minorFilmerFact).toBe(MINOR_FILMER_FACT_EN);
    expect(copy("pt").minorSurferFact).toBe(MINOR_SURFER_FACT_PT);
    expect(copy("pt").minorFilmerFact).toBe(MINOR_FILMER_FACT_PT);
  });

  it("does not make a minor's video publicly reachable", () => {
    const access = athleteAccess(
      {
        birthDate: new Date("2011-06-01T00:00:00.000Z"),
        accountStatus: "ACTIVE",
        signedUpMinor: true,
        publicOptIn: false,
      },
      new Date("2026-11-29T15:00:00.000Z"),
    );
    expect(access.publicVideo).toBe(false);
    for (const surface of ["video", "media", "lineup", "share", "card", "feed", "receipt"] as const) {
      expect(surfaceIsOpen(access, surface), surface).toBe(false);
    }
    expect(entryMediaAudience({ publicVideo: false, ownerId: "minor", viewerId: null })).toBe("hidden");
    expect(entryMediaAudience({ publicVideo: false, ownerId: "minor", viewerId: "judge", viewerRole: "ATHLETE" })).toBe("hidden");
    expect(entryMediaAudience({ publicVideo: false, ownerId: "minor", viewerId: "minor", viewerRole: "ATHLETE" })).toBe("private");
    expect(entryMediaAudience({ publicVideo: false, ownerId: "minor", viewerId: "desk", viewerRole: "ADMIN" })).toBe("private");
    expect(openGraphForPrivate().showsVideoFrame).toBe(false);
  });
});
