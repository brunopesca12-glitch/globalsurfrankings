import { afterAll, describe, expect, it, vi } from "vitest";

const headerBag = new Map<string, string>();

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => headerBag.get(name) ?? null,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const error = new Error("REDIRECT");
    (error as Error & { url: string }).url = url;
    throw error;
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { acceptGuardianConsent, renewGuardianVideoLicense } from "@/app/actions/guardian";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { GUARDIAN_VIDEO_LICENSE_VERSION, consentStatements, consentTextHash, guardianConsentBundle, guardianSecret, issueGuardianToken, licenseTextFor } from "@/lib/guardian";
import { TERMS_VERSION } from "@/lib/legal";

const databaseUrl = process.env.DATABASE_URL ?? "";
const useDatabase = /localhost|127\.0\.0\.1/.test(databaseUrl);
if (process.env.CI && !useDatabase) {
  throw new Error("CI integration tests need Postgres at localhost.");
}

describe.skipIf(!useDatabase)("guardian accept form as the browser sends it", () => {
  const stamp = `${Date.now()}`;
  const userIds: string[] = [];

  afterAll(async () => {
    if (userIds.length > 0) {
      await prisma.guardianConsent.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.guardianToken.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.guardian.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  async function submit(input: { path: string; cookie: string | null; locale: "en" | "pt"; crlf: boolean }) {
    const user = await prisma.user.create({
      data: {
        email: `minor-${input.locale}-${input.cookie ?? "none"}-${stamp}@test.local`,
        passwordHash: "x",
        name: "Reef",
        accountStatus: "PENDING_GUARDIAN",
        signedUpMinor: true,
        birthDate: new Date("2012-06-01"),
        guardian: { create: { email: `parent-${input.locale}-${stamp}@test.local`, signupBand: "13-15" } },
      },
    });
    userIds.push(user.id);
    const issued = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
    await prisma.guardianToken.create({
      data: { userId: user.id, purpose: "ACCEPT", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
    });
    const bundle = guardianConsentBundle(input.locale);
    const form = new FormData();
    form.set("token", issued.token);
    form.set("guardianName", "Ada Parent");
    form.set("relationship", "parent");
    form.set("adult", "on");
    for (const key of ["account", "judges", "license", "closed", "record"]) form.set(key, "on");
    form.set("terms", "on");
    form.set("consentLocale", bundle.locale);
    form.set("consentVersion", bundle.version);
    form.set("consentText", input.crlf ? bundle.text.replace(/\n/g, "\r\n") : bundle.text);
    form.set("consentHash", bundle.hash);
    headerBag.clear();
    headerBag.set("x-gsr-pathname", input.path);
    if (input.cookie) headerBag.set("cookie", `gsr-locale=${input.cookie}`);
    const request = new Request("https://gsr.surf/guardian/accept", { method: "POST", body: form });
    const posted = await request.formData();
    let url = "";
    try {
      await acceptGuardianConsent(posted);
    } catch (error) {
      url = (error as Error & { url?: string }).url ?? "";
    }
    const row = await prisma.guardianConsent.findFirst({ where: { userId: user.id }, orderBy: { acceptedAt: "desc" } });
    return { url, row, bundle };
  }

  it("stores the normalized text for an English link, a Portuguese link, and both cookies", async () => {
    const cases = [
      { path: "/guardian/accept", cookie: "pt", locale: "en" as const },
      { path: "/pt/guardian/accept", cookie: "en", locale: "pt" as const },
      { path: "/guardian/accept", cookie: null, locale: "en" as const },
      { path: "/pt/guardian/accept", cookie: null, locale: "pt" as const },
    ];
    for (const item of cases) {
      const result = await submit({ ...item, crlf: true });
      expect(result.url).toContain("done=1");
      expect(result.row?.consentLocale).toBe(item.locale);
      expect(result.row?.shownText).toBe(result.bundle.text);
      expect(result.row?.shownText).not.toContain("\r");
      expect(result.row?.consentTextHash).toBe(result.bundle.hash);
      expect(result.row?.licenseVersion).toBe("2026-12-04");
      expect(result.row?.licenseVersion).toBe(GUARDIAN_VIDEO_LICENSE_VERSION);
      expect(result.row?.termsVersion).toBe(TERMS_VERSION);
    }
  });

  it("does not store a tampered bundle", async () => {
    const user = await prisma.user.create({
      data: {
        email: `tamper-${stamp}@test.local`,
        passwordHash: "x",
        name: "Reef",
        accountStatus: "PENDING_GUARDIAN",
        signedUpMinor: true,
        birthDate: new Date("2012-06-01"),
        guardian: { create: { email: `tamper-parent-${stamp}@test.local`, signupBand: "16-17" } },
      },
    });
    userIds.push(user.id);
    const issued = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
    await prisma.guardianToken.create({
      data: { userId: user.id, purpose: "ACCEPT", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
    });
    const bundle = guardianConsentBundle("en");
    const form = new FormData();
    form.set("token", issued.token);
    form.set("guardianName", "Ada Parent");
    form.set("relationship", "parent");
    form.set("adult", "on");
    form.set("account", "on");
    form.set("judges", "on");
    form.set("license", "on");
    form.set("closed", "on");
    form.set("record", "on");
    form.set("terms", "on");
    form.set("consentLocale", "en");
    form.set("consentVersion", bundle.version);
    form.set("consentText", `${bundle.text}\nextra`);
    form.set("consentHash", bundle.hash);
    headerBag.clear();
    headerBag.set("x-gsr-pathname", "/guardian/accept");
    const request = new Request("https://gsr.surf/guardian/accept", { method: "POST", body: form });
    let url = "";
    try {
      await acceptGuardianConsent(await request.formData());
    } catch (error) {
      url = (error as Error & { url?: string }).url ?? "";
    }
    expect(url).toContain("error=consent-text");
    expect(url).not.toContain("error=consent&");
    expect(url).not.toContain("error=consent\"");
    const storedToken = await prisma.guardianToken.findFirst({ where: { userId: user.id } });
    expect(storedToken?.usedAt).toBeNull();
    expect(await prisma.guardianConsent.findFirst({ where: { userId: user.id } })).toBeNull();
  });

  it("refuses an outdated acceptance text in English and Portuguese without using the token", async () => {
    for (const locale of ["en", "pt"] as const) {
      const user = await prisma.user.create({
        data: {
          email: `stale-${locale}-${stamp}@test.local`,
          passwordHash: "x",
          name: "Reef",
          accountStatus: "PENDING_GUARDIAN",
          signedUpMinor: true,
          birthDate: new Date("2012-06-01"),
          guardian: { create: { email: `stale-parent-${locale}-${stamp}@test.local`, signupBand: "13-15" } },
        },
      });
      userIds.push(user.id);
      const issued = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
      await prisma.guardianToken.create({
        data: { userId: user.id, purpose: "ACCEPT", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
      });
      const bundle = guardianConsentBundle(locale);
      const previous = bundle.text.replace(
        locale === "en"
          ? "Judges see the video. The public does not, while the surfer is under 18. Judging is part of taking part."
          : "Os juízes veem o vídeo. O público não vê, enquanto o surfista tiver menos de 18 anos. Julgar faz parte de participar.",
        locale === "en"
          ? "Judges see the video. The public does not, while the surfer is under 18."
          : "Os juízes veem o vídeo. O público não vê, enquanto o surfista tiver menos de 18 anos.",
      );
      const form = new FormData();
      form.set("token", issued.token);
      form.set("guardianName", "Ada Parent");
      form.set("relationship", "parent");
      form.set("adult", "on");
      for (const key of ["account", "judges", "license", "closed", "record"]) form.set(key, "on");
      form.set("terms", "on");
      form.set("consentLocale", locale);
      form.set("consentVersion", bundle.version);
      form.set("consentText", previous);
      form.set("consentHash", bundle.hash);
      headerBag.clear();
      headerBag.set("x-gsr-pathname", locale === "pt" ? "/pt/guardian/accept" : "/guardian/accept");
      const request = new Request("https://gsr.surf/guardian/accept", { method: "POST", body: form });
      let url = "";
      try {
        await acceptGuardianConsent(await request.formData());
      } catch (error) {
        url = (error as Error & { url?: string }).url ?? "";
      }
      expect(url).toContain("error=consent-text");
      expect(url).not.toContain("Ada");
      expect(await prisma.guardianToken.findFirst({ where: { userId: user.id } })).toMatchObject({ usedAt: null });
      expect(await prisma.guardianConsent.findFirst({ where: { userId: user.id } })).toBeNull();
    }
  });

  it("keeps the incomplete-form message when a statement is missing", async () => {
    const user = await prisma.user.create({
      data: {
        email: `incomplete-${stamp}@test.local`,
        passwordHash: "x",
        name: "Reef",
        accountStatus: "PENDING_GUARDIAN",
        signedUpMinor: true,
        birthDate: new Date("2012-06-01"),
        guardian: { create: { email: `incomplete-parent-${stamp}@test.local`, signupBand: "13-15" } },
      },
    });
    userIds.push(user.id);
    const issued = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
    await prisma.guardianToken.create({
      data: { userId: user.id, purpose: "ACCEPT", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
    });
    const bundle = guardianConsentBundle("en");
    const form = new FormData();
    form.set("token", issued.token);
    form.set("guardianName", "Ada Parent");
    form.set("relationship", "parent");
    form.set("terms", "on");
    form.set("consentLocale", "en");
    form.set("consentVersion", bundle.version);
    form.set("consentText", bundle.text);
    form.set("consentHash", bundle.hash);
    headerBag.clear();
    headerBag.set("x-gsr-pathname", "/guardian/accept");
    const request = new Request("https://gsr.surf/guardian/accept", { method: "POST", body: form });
    let url = "";
    try {
      await acceptGuardianConsent(await request.formData());
    } catch (error) {
      url = (error as Error & { url?: string }).url ?? "";
    }
    expect(url).toContain("error=consent");
    expect(url).not.toContain("error=consent-text");
    expect(await prisma.guardianToken.findFirst({ where: { userId: user.id } })).toMatchObject({ usedAt: null });
  });

  it("returns the reload message for an old version or hash in English and Portuguese", async () => {
    for (const locale of ["en", "pt"] as const) {
      const user = await prisma.user.create({
        data: {
          email: `stale-version-${locale}-${stamp}@test.local`,
          passwordHash: "x",
          name: "Reef",
          accountStatus: "PENDING_GUARDIAN",
          signedUpMinor: true,
          birthDate: new Date("2012-06-01"),
          guardian: { create: { email: `stale-version-parent-${locale}-${stamp}@test.local`, signupBand: "13-15" } },
        },
      });
      userIds.push(user.id);
      const issued = issueGuardianToken({ userId: user.id, purpose: "ACCEPT", secret: guardianSecret() });
      await prisma.guardianToken.create({
        data: { userId: user.id, purpose: "ACCEPT", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
      });
      const bundle = guardianConsentBundle(locale);
      const path = locale === "pt" ? "/pt/guardian/accept" : "/guardian/accept";
      for (const posted of [
        { consentVersion: "2026-11-29", consentHash: bundle.hash },
        { consentVersion: bundle.version, consentHash: `${bundle.hash}ff` },
      ]) {
        const form = new FormData();
        form.set("token", issued.token);
        form.set("guardianName", "Ada Parent");
        form.set("relationship", "parent");
        form.set("adult", "on");
        for (const key of ["account", "judges", "license", "closed", "record"]) form.set(key, "on");
        form.set("terms", "on");
        form.set("consentLocale", locale);
        form.set("consentVersion", posted.consentVersion);
        form.set("consentText", bundle.text);
        form.set("consentHash", posted.consentHash);
        headerBag.clear();
        headerBag.set("x-gsr-pathname", path);
        const request = new Request("https://gsr.surf/guardian/accept", { method: "POST", body: form });
        let url = "";
        try {
          await acceptGuardianConsent(await request.formData());
        } catch (error) {
          url = (error as Error & { url?: string }).url ?? "";
        }
        expect(url).toContain("error=consent-text");
        expect(url).not.toContain("error=invalid");
        expect(url).not.toContain("error=license");
        expect(url).not.toContain("error=guardian");
        expect(url).not.toContain("error=terms");
        expect(copy(locale).guardianConsentTextError).toBe(
          locale === "pt" ? "O texto mudou; recarregue a página e aceite de novo." : "The text changed. Reload the page and accept again.",
        );
        expect(copy(locale).guardianConsentTextError).not.toBe(copy(locale).guardianFillError);
        expect(copy(locale).guardianConsentTextError).not.toBe(copy(locale).guardianManageInvalid);
      }
      expect(await prisma.guardianToken.findFirst({ where: { userId: user.id } })).toMatchObject({ usedAt: null });
      expect(await prisma.guardianConsent.findFirst({ where: { userId: user.id } })).toBeNull();
    }
  });

  it("records 2026-12-04 on a fresh renewal and refuses an old manage form", async () => {
    for (const locale of ["en", "pt"] as const) {
      const user = await prisma.user.create({
        data: {
          email: `renew-${locale}-${stamp}@test.local`,
          passwordHash: "x",
          name: "Reef",
          accountStatus: "ACTIVE",
          signedUpMinor: true,
          birthDate: new Date("2012-06-01"),
          guardian: {
            create: {
              email: `renew-parent-${locale}-${stamp}@test.local`,
              signupBand: "13-15",
              legalName: "Ada Parent",
              relationship: "parent",
            },
          },
        },
        include: { guardian: true },
      });
      userIds.push(user.id);
      await prisma.guardianConsent.create({
        data: {
          userId: user.id,
          guardianId: user.guardian?.id,
          guardianEmail: `renew-parent-${locale}-${stamp}@test.local`,
          termsVersion: TERMS_VERSION,
          acceptedAt: new Date("2026-11-29T12:00:00.000Z"),
          ipAddress: "unknown",
          userAgent: "test",
          subjectEmailHash: "abc",
          signupBand: "13-15",
          licenseVersion: "2026-11-29",
          licenseText: "old",
          guardianName: "Ada Parent",
          relationship: "parent",
        },
      });
      const issued = issueGuardianToken({ userId: user.id, purpose: "MANAGE", secret: guardianSecret() });
      await prisma.guardianToken.create({
        data: { userId: user.id, purpose: "MANAGE", tokenHash: issued.tokenHash, expiresAt: issued.expiresAt },
      });
      const bundle = guardianConsentBundle(locale);
      const path = locale === "pt" ? "/pt/guardian/manage" : "/guardian/manage";
      async function post(fields: { version: string; hash: string }) {
        const form = new FormData();
        form.set("token", issued.token);
        form.set("license", "on");
        form.set("consentLocale", locale);
        form.set("consentVersion", fields.version);
        form.set("consentText", bundle.text);
        form.set("consentHash", fields.hash);
        headerBag.clear();
        headerBag.set("x-gsr-pathname", path);
        const request = new Request("https://gsr.surf/guardian/manage", { method: "POST", body: form });
        let url = "";
        try {
          await renewGuardianVideoLicense(await request.formData());
        } catch (error) {
          url = (error as Error & { url?: string }).url ?? "";
        }
        return url;
      }
      const oldVersion = await post({ version: "2026-11-29", hash: bundle.hash });
      const oldHash = await post({ version: bundle.version, hash: `${bundle.hash}ff` });
      expect(oldVersion).toContain("error=consent-text");
      expect(oldHash).toContain("error=consent-text");
      expect(oldVersion).not.toContain("error=license");
      expect(oldVersion).not.toContain("error=invalid");
      expect(oldHash).not.toContain("error=license");
      expect(oldHash).not.toContain("error=invalid");
      expect(copy(locale).guardianConsentTextError).not.toBe(copy(locale).guardianManageInvalid);
      expect(await prisma.guardianConsent.count({ where: { userId: user.id } })).toBe(1);
      const renewed = await post({ version: bundle.version, hash: bundle.hash });
      expect(renewed).toContain("done=licensed");
      const rows = await prisma.guardianConsent.findMany({ where: { userId: user.id }, orderBy: { acceptedAt: "desc" } });
      expect(rows).toHaveLength(2);
      expect(rows[0]?.licenseVersion).toBe("2026-12-04");
      const license = licenseTextFor(locale);
      const judges = consentStatements(locale).judges;
      const shown = [judges, license].join("\n");
      expect(rows[0]?.consentLocale).toBe(locale);
      expect(rows[0]?.licenseText).toBe(license);
      expect(rows[0]?.shownText).toBe(shown);
      expect(rows[0]?.choices).toBe(shown);
      expect(rows[0]?.shownText).toContain(license);
      expect(rows[0]?.shownText).toContain(judges);
      expect(rows[0]?.consentTextHash).toBe(consentTextHash(shown));
      expect(rows[0]?.consentTextHash).toBe(consentTextHash(rows[0]?.shownText ?? ""));
    }
  });
});
