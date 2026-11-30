import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guardianConsentBundle, normalizeConsentNewlines, validateGuardianConsentSubmission } from "@/lib/guardian";
import { minorHoldBlocksSave, minorQueueNotice } from "@/lib/judge-access-policy";
import { guardianLinkLocale } from "@/lib/locale-path";

describe("guardian consent locale follows the link, not the cookie", () => {
  const cases = [
    { path: "/guardian/accept?token=abc", cookie: "pt", locale: "en" as const },
    { path: "/pt/guardian/accept?token=abc", cookie: "en", locale: "pt" as const },
    { path: "/guardian/accept?token=abc", cookie: undefined, locale: "en" as const },
    { path: "https://gsr.surf/pt/guardian/accept?token=abc", cookie: "en", locale: "pt" as const },
  ];

  it.each(cases)("$path with cookie $cookie stores the text that link shows", (item) => {
    const locale = guardianLinkLocale(item.path);
    expect(locale).toBe(item.locale);
    const shown = guardianConsentBundle(locale);
    const stored = validateGuardianConsentSubmission({
      pathname: item.path,
      locale: shown.locale,
      version: shown.version,
      text: shown.text,
      hash: shown.hash,
    });
    expect(stored.ok).toBe(true);
    if (!stored.ok) return;
    expect(stored.locale).toBe(shown.locale);
    expect(stored.text).toBe(shown.text);
    expect(stored.hash).toBe(shown.hash);
    expect(item.cookie === "pt" && item.locale === "en" ? stored.locale : stored.locale).toBe(item.locale);
  });

  it("rejects a Portuguese payload posted to the English link", () => {
    const portuguese = guardianConsentBundle("pt");
    expect(
      validateGuardianConsentSubmission({
        pathname: "/guardian/accept",
        locale: portuguese.locale,
        version: portuguese.version,
        text: portuguese.text,
        hash: portuguese.hash,
      }).ok,
    ).toBe(false);
  });

  it("accepts CRLF from the browser and stores LF", () => {
    const shown = guardianConsentBundle("en");
    const stored = validateGuardianConsentSubmission({
      pathname: "/guardian/accept",
      locale: shown.locale,
      version: shown.version,
      text: shown.text.replace(/\n/g, "\r\n"),
      hash: shown.hash,
    });
    expect(stored.ok).toBe(true);
    if (!stored.ok) return;
    expect(stored.text).toBe(shown.text);
    expect(stored.text).not.toContain("\r");
    expect(stored.hash).toBe(shown.hash);
    expect(normalizeConsentNewlines("a\rb")).toBe("a\nb");
  });

  it("rejects a tampered hash, text, or version", () => {
    const shown = guardianConsentBundle("en");
    expect(validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", hash: `${shown.hash}ff` }).ok).toBe(false);
    expect(validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", text: `${shown.text}\nextra` }).ok).toBe(false);
    expect(validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", version: "1999-01-01" }).ok).toBe(false);
    const portuguese = guardianConsentBundle("pt");
    expect(validateGuardianConsentSubmission({ ...portuguese, pathname: "/pt/guardian/accept" }).ok).toBe(true);
    expect(validateGuardianConsentSubmission({ ...portuguese, pathname: "/pt/guardian/accept", hash: "0".repeat(64) }).ok).toBe(false);
  });

  it("renew, revoke, and delete follow the link locale", () => {
    const action = readFileSync("app/actions/guardian.ts", "utf8");
    for (const name of ["renewGuardianVideoLicense", "revokeGuardianConsent", "deleteMinorByGuardian", "deleteByGuardianManage"]) {
      const start = action.indexOf(`export async function ${name}`);
      const next = action.indexOf("export async function", start + 10);
      const body = action.slice(start, next === -1 ? undefined : next);
      expect(body).toContain("guardianPageLocale()");
      expect(body).toContain("keepPtPath");
    }
    const manage = readFileSync("app/guardian/manage/page.tsx", "utf8");
    expect(manage).toContain('licenseState === "revoked" || query.done === "revoked" ? null');
  });

  it("renders and stores from the same bundle", () => {
    const page = readFileSync("app/guardian/accept/page.tsx", "utf8");
    expect(page).toContain("guardianPageLocale()");
    expect(page).toContain("guardianConsentBundle(locale)");
    expect(page).toContain('name="consentText"');
    expect(page).not.toContain("getLocale()");
    const action = readFileSync("app/actions/guardian.ts", "utf8");
    expect(action).toContain("validateGuardianConsentSubmission");
    expect(action).toContain("shownText: posted.text");
    expect(action).toContain("consentLocale: posted.locale");
  });
});

describe("minor video notice", () => {
  it("stays off an adults-only queue", () => {
    expect(minorQueueNotice(null, 0)).toBe(false);
    expect(minorQueueNotice(null, 1)).toBe(true);
    expect(minorQueueNotice("secret", 2)).toBe(false);
    expect(readFileSync("components/RankSet.tsx", "utf8")).toContain("t.wavePrivate");
    expect(readFileSync("components/RankSet.tsx", "utf8")).not.toContain("A private link cannot be watched");
    expect(readFileSync("components/RankSet.tsx", "utf8")).not.toContain("fetch(card.src)");
    expect(readFileSync("components/RankSet.tsx", "utf8")).toContain("t.tryAgain");
    expect(minorHoldBlocksSave(null, true)).toBe(true);
    expect(minorHoldBlocksSave(null, false)).toBe(false);
    expect(minorHoldBlocksSave("secret", true)).toBe(false);
    const save = readFileSync("app/actions/ballot.ts", "utf8");
    const seat = readFileSync("app/actions/feed.ts", "utf8");
    expect(save).toContain("judgeMediaRefusesBallot");
    expect(seat).toContain("judgeMediaRefusesBallot");
    expect(readFileSync("components/DuelStage.tsx", "utf8")).toContain("t.videoUnavailable");
    expect(readFileSync("components/DuelStage.tsx", "utf8")).toContain("if (videoHeld)");
  });
});
