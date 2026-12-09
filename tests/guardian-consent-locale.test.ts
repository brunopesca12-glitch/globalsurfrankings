import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { consentStatements, consentTextHash, guardianConsentBundle, guardianConsentFields, guardianConsentLetter, licenseTextFor, normalizeConsentNewlines, renewalConsentFields, validateGuardianConsentSubmission, GUARDIAN_VIDEO_LICENSE_VERSION } from "@/lib/guardian";
import { TERMS_VERSION } from "@/lib/legal";
import { copy } from "@/lib/i18n";
import { minorQueueNotice } from "@/lib/judge-access-policy";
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
    expect(stored.locale).toBe(item.locale);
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
    const badHash = validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", hash: `${shown.hash}ff` });
    const badText = validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", text: `${shown.text}\nextra` });
    const badVersion = validateGuardianConsentSubmission({ ...shown, pathname: "/guardian/accept", version: "1999-01-01" });
    expect(badHash.ok).toBe(false);
    expect(badText.ok).toBe(false);
    expect(badVersion.ok).toBe(false);
    if (badHash.ok || badText.ok || badVersion.ok) return;
    expect(badHash.reason).toBe("stale");
    expect(badVersion.reason).toBe("stale");
    expect(badText.reason).toBe("invalid");
  });

  it("records 2026-12-04 on a fresh consent and asks for a reload when the version or hash is old", () => {
    expect(GUARDIAN_VIDEO_LICENSE_VERSION).toBe("2026-12-04");
    expect(TERMS_VERSION).toBe("2026-12-05");
    const recorded = guardianConsentFields({
      guardianEmail: "ada@example.com",
      guardianName: "Ada Lima",
      relationship: "parent",
      termsVersion: TERMS_VERSION,
      acceptedAt: new Date("2026-12-04T15:00:00.000Z"),
      ipAddress: "203.0.113.8",
      userAgent: "Browser",
    });
    expect(recorded.licenseVersion).toBe("2026-12-04");
    expect(renewalConsentFields("en").licenseVersion).toBe("2026-12-04");
    expect(renewalConsentFields("pt").licenseVersion).toBe("2026-12-04");
    for (const locale of ["en", "pt"] as const) {
      const shown = guardianConsentBundle(locale);
      const path = locale === "pt" ? "/pt/guardian/accept" : "/guardian/accept";
      const fresh = validateGuardianConsentSubmission({ ...shown, pathname: path });
      expect(fresh.ok).toBe(true);
      if (!fresh.ok) return;
      expect(fresh.version).toBe("2026-12-04");
      const oldVersion = validateGuardianConsentSubmission({ ...shown, pathname: path, version: "2026-11-29" });
      const oldHash = validateGuardianConsentSubmission({ ...shown, pathname: path, hash: consentTextHash("previous consent") });
      expect(oldVersion.ok).toBe(false);
      expect(oldHash.ok).toBe(false);
      if (oldVersion.ok || oldHash.ok) return;
      expect(oldVersion.reason).toBe("stale");
      expect(oldHash.reason).toBe("stale");
      expect(copy(locale).guardianConsentTextError).toBe(
        locale === "pt" ? "O texto mudou; recarregue a página e aceite de novo." : "The text changed. Reload the page and accept again.",
      );
      expect(copy(locale).guardianConsentTextError).not.toBe(copy(locale).guardianFillError);
      expect(copy(locale).guardianConsentTextError).not.toBe(copy(locale).guardianManageInvalid);
    }
  });

  it("accepts the current judging sentence in both languages and refuses the previous text", () => {
    const en = guardianConsentBundle("en");
    const pt = guardianConsentBundle("pt");
    const storedEn = validateGuardianConsentSubmission({
      pathname: "/guardian/accept",
      locale: en.locale,
      version: en.version,
      text: en.text,
      hash: en.hash,
    });
    const storedPt = validateGuardianConsentSubmission({
      pathname: "/pt/guardian/accept",
      locale: pt.locale,
      version: pt.version,
      text: pt.text,
      hash: pt.hash,
    });
    expect(storedEn.ok).toBe(true);
    expect(storedPt.ok).toBe(true);
    expect(en.text).toContain(
      "Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.",
    );
    expect(pt.text).toContain(
      "Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos.",
    );
    const previousEn = en.text.replace(
      "Judges see the video. The public does not, while the surfer is under 18. Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.",
      "Judges see the video. The public does not, while the surfer is under 18.",
    );
    expect(previousEn).not.toBe(en.text);
    expect(
      validateGuardianConsentSubmission({
        pathname: "/guardian/accept",
        locale: "en",
        version: en.version,
        text: previousEn,
        hash: consentTextHash(previousEn),
      }).ok,
    ).toBe(false);
    const previousPt = pt.text.replace(
      "Os juízes veem o vídeo. O público não vê, enquanto o surfista tiver menos de 18 anos. Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos.",
      "Os juízes veem o vídeo. O público não vê, enquanto o surfista tiver menos de 18 anos.",
    );
    expect(previousPt).not.toBe(pt.text);
    expect(
      validateGuardianConsentSubmission({
        pathname: "/pt/guardian/accept",
        locale: "pt",
        version: pt.version,
        text: previousPt,
        hash: consentTextHash(previousPt),
      }).ok,
    ).toBe(false);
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
    expect(action).not.toContain("error=text-updated");
    expect(action).toContain("error=consent-text");
    expect(page).not.toContain("text-updated");
    expect(page).toContain('query.error === "consent-text"');
    expect(page).toContain("guardianConsentTextError");
    expect(copy("en").guardianConsentTextError).toBe("The text changed. Reload the page and accept again.");
    expect(copy("pt").guardianConsentTextError).toBe("O texto mudou; recarregue a página e aceite de novo.");
    expect(copy("en").guardianFillError).toBe("Fill your name, your relationship, and every statement.");
    expect(copy("pt").guardianFillError).toBe("Preencha seu nome, o vínculo e todas as declarações.");
    const manage = readFileSync("app/guardian/manage/page.tsx", "utf8");
    expect(manage).toContain("guardianConsentBundle(locale)");
    expect(manage).toContain('query.error === "consent-text"');
    expect(manage).toContain("guardianConsentTextError");
    expect(manage).not.toContain("text-updated");
    expect(manage).toContain("guardianManageInvalid");
    expect(manage).toContain("consentStatements(locale).judges");
    expect(manage.indexOf("licenseTextFor(locale)")).toBeGreaterThan(manage.indexOf("consentStatements(locale).judges"));
    expect(readFileSync("app/actions/auth.ts", "utf8")).not.toContain("validateGuardianConsentSubmission");
    expect(consentStatements("en").judges).toContain("including Biggest Paddle-In Wave.");
    expect(consentStatements("pt").judges).toContain("inclusive da Maior Onda Remada.");
    const letter = guardianConsentLetter({
      nickname: "Reef",
      acceptUrl: "https://gsr.surf/guardian/accept?token=x",
      deleteUrl: "https://gsr.surf/guardian/delete?token=x",
      manageUrl: "https://gsr.surf/guardian/manage?token=x",
      band: "13-15",
    });
    expect(letter.text).not.toContain("Biggest Paddle-In Wave");
    expect(letter.text).not.toContain("Maior Onda Remada");
  });

  it("records the license and the judging sentence shown on renewal, in that locale", () => {
    for (const locale of ["en", "pt"] as const) {
      const license = licenseTextFor(locale);
      const judges = consentStatements(locale).judges;
      const shown = [judges, license].join("\n");
      const recorded = renewalConsentFields(locale);
      const other = locale === "en" ? "pt" : "en";
      expect(recorded.consentLocale).toBe(locale);
      expect(recorded.licenseText).toBe(license);
      expect(recorded.licenseVersion).toBe(GUARDIAN_VIDEO_LICENSE_VERSION);
      expect(recorded.shownText).toBe(shown);
      expect(recorded.choices).toBe(shown);
      expect(recorded.shownText).toContain(license);
      expect(recorded.shownText).toContain(judges);
      expect(recorded.consentTextHash).toBe(consentTextHash(shown));
      expect(recorded.consentTextHash).toBe(consentTextHash(recorded.shownText));
      expect(recorded.shownText).not.toContain(licenseTextFor(other));
      expect(recorded.shownText).not.toContain(consentStatements(other).judges);
    }
  });
});

describe("minor video notice", () => {
  it("stays off an adults-only queue", () => {
    expect(minorQueueNotice(null, 0)).toBe(false);
    expect(minorQueueNotice(null, 1)).toBe(true);
    expect(minorQueueNotice("secret", 2)).toBe(false);
    expect(readFileSync("components/RankSet.tsx", "utf8")).toContain("t.wavePrivate");
    expect(readFileSync("components/RankSet.tsx", "utf8")).not.toContain("A private link cannot be watched");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("minorQueueNotice");
  });
});
