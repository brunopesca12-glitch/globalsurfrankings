import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MINOR_SIGNUP_FIELDS } from "@/lib/age";
import { CompleteProfileForm, ProfileForm } from "@/components/Forms";
import { profileAsks, countryToSave } from "@/lib/profile-asks";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children),
}));

vi.mock("@/app/actions/auth", () => ({
  login: async () => ({ error: null }),
  register: async () => ({ error: null }),
}));

vi.mock("@/app/actions/password", () => ({
  requestPasswordReset: async () => ({ error: null, notice: null }),
  resetPassword: async () => ({ error: null, notice: null }),
}));

vi.mock("@/app/actions/entry", () => ({
  submitEntry: async () => ({ error: null }),
}));

vi.mock("@/app/actions/profile", () => ({
  completeAthleteProfile: async () => ({ error: null, saved: false }),
  updateProfile: async () => ({ error: null, saved: false }),
}));

const TERMS_LINE_50 =
  "              country, or city until they accept. The box you tick at signup is an acknowledgement that the guardian";

function html(node: ReactNode): string {
  return renderToStaticMarkup(node);
}

describe("profile asks only for what signup did not already store", () => {
  it("does not ask an adult again for gender or country", () => {
    expect(profileAsks({ sex: "W", country: "PT" })).toEqual({ sex: false, country: false });
    expect(countryToSave(null, "PT")).toBe("PT");
    expect(countryToSave("", "br")).toBe("BR");
    expect(countryToSave("EU", "BR")).toBeNull();
    const form = html(
      createElement(ProfileForm, {
        displayName: "Ada",
        city: "",
        club: "",
        country: "PT",
        bio: "",
        hashtags: "",
        walletNetwork: "",
        walletAddress: "",
        askCountry: false,
        locale: "en",
      }),
    );
    expect(form).not.toContain('name="country"');
    expect(form).not.toContain('name="sex"');
    expect(form).toContain('name="city"');
  });

  it("still asks a minor, because edition and country are not kept until the guardian accepts", () => {
    const lines = readFileSync("app/terms/page.tsx", "utf8").split("\n");
    expect(lines[49]).toBe(TERMS_LINE_50);
    expect(lines[48]).toContain("We do not keep edition,");
    expect(MINOR_SIGNUP_FIELDS).toEqual(["email", "password", "birthDate", "nickname", "guardianEmail"]);
    expect(profileAsks({ sex: null, country: null })).toEqual({ sex: true, country: true });

    const asked = html(
      createElement(CompleteProfileForm, { askSex: true, askCountry: true, privateProfile: true, locale: "pt" }),
    );
    expect(asked).toContain('name="sex"');
    expect(asked).toContain('name="country"');
    expect(asked).not.toContain('name="city"');

    const known = html(
      createElement(CompleteProfileForm, { askSex: false, askCountry: false, sex: "W", country: "PT", locale: "en" }),
    );
    expect(known).toContain('type="hidden" name="sex" value="W"');
    expect(known).toContain('type="hidden" name="country" value="PT"');
    expect(known).not.toContain("<select");

    const guardian = readFileSync("app/actions/guardian.ts", "utf8");
    const accept = guardian.slice(
      guardian.indexOf("export async function acceptGuardianConsent"),
      guardian.indexOf("export async function deleteMinorByGuardian"),
    );
    expect(accept).not.toContain("athlete.create");
    expect(accept).not.toMatch(/sex:/);
    expect(accept).not.toMatch(/country:/);
    const refuse = guardian.slice(
      guardian.indexOf("export async function deleteMinorByGuardian"),
      guardian.indexOf("export async function resendGuardianLink"),
    );
    expect(refuse).toContain("await eraseAccount(user.id)");
    const cron = readFileSync("app/api/cron/compliance/route.ts", "utf8");
    expect(cron).toContain('accountStatus: "PENDING_GUARDIAN"');
    expect(cron).toContain("await eraseAccount(user.id)");
    expect(readFileSync("app/actions/auth.ts", "utf8")).toContain(
      "Terms: edition, country, and city are not kept until the guardian accepts.",
    );
  });
});
