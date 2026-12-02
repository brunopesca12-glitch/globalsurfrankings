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

import { acceptGuardianConsent } from "@/app/actions/guardian";
import { prisma } from "@/lib/db";
import { guardianConsentBundle, guardianSecret, issueGuardianToken } from "@/lib/guardian";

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
});
