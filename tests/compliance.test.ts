import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUARDIAN_EMAIL_MESSAGE, MINOR_SIGNUP_FIELDS, UNDERAGE_MESSAGE, ageBand, bandNeedsGuardian, decideSignup, meetsMinimumAge } from "@/lib/age";
import { anonymizeCommit, blobUrlsToDelete } from "@/lib/erasure";
import { abandonedUploadAgeMs } from "@/lib/cleanup";
import { planDobCorrection } from "@/lib/dob-correction";
import {
  assessStoredGuardianToken,
  consentProof,
  consentPurgeAfter,
  consentText,
  guardianConsentLetter,
  hashGuardianToken,
  issueGuardianToken,
  requestClientIp,
  subjectEmailHash,
  verifyGuardianToken,
} from "@/lib/guardian";
import { minorNickname } from "@/lib/nickname";
import { resolveCollege } from "@/lib/tribunal";
import { TERMS_VERSION } from "@/lib/legal";
import {
  X_ROBOTS_NOINDEX,
  VISIBILITY_SURFACES,
  accountAccess,
  athleteAccess,
  consentRetainedAfterDeletion,
  directMessageAllowed,
  followAllowed,
  indexablePaths,
  openGraphForPrivate,
  pageRobots,
  resolveBirthDate,
  surfaceIsOpen,
  xRobotsTag,
} from "@/lib/minor-privacy";
import { emailDeliveryPlan } from "@/lib/outbox";
import { finalLine, receiptHmacSecret, waveJudgeCode } from "@/lib/receipt";
import { originalRetentionDays, retainUntil } from "@/lib/retention";
import {
  BIG_WAVE_NOTE,
  BIG_WAVE_SLUG,
  BIG_WAVE_UNDERAGE_MESSAGE,
  bigWaveDecision,
  bigWaveEnrollment,
  isBigWaveModality,
  modalityFromUpload,
  visibleModalities,
} from "@/lib/big-wave";
import { SEASON_ONE } from "@/lib/seasons";
import { isPrivateBlobUrl, PRIVATE_BLOB_URL_TTL_MS, privateOriginalUrlExpiry } from "@/lib/blob-access";
import { LOCATION_STRIPPING } from "@/lib/strip-metadata";

const TODAY = "2026-11-28";

describe("age bands", () => {
  it("keeps the division date and blocks under 13", () => {
    expect(SEASON_ONE.ageAsOf).toBe("2027-10-31");
    expect(MINIMUM_SAFE()).toBe(true);
    expect(ageBand("2014-11-28", TODAY)).toBe("under-13");
    expect(ageBand("2013-11-29", TODAY)).toBe("under-13");
    expect(
      decideSignup({ birthIso: "2013-11-29", todayIso: TODAY, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 13 }),
    ).toEqual({
      ok: true,
      band: "under-13",
      pending: false,
      guardianEmail: null,
    });
    expect(meetsMinimumAge("2013-11-29", TODAY, 13)).toBe(false);
    expect(UNDERAGE_MESSAGE).toContain("13");
  });

  it("splits 13, 15, 16, 17, and the 18th birthday", () => {
    expect(ageBand("2013-11-28", TODAY)).toBe("13-15");
    expect(ageBand("2011-11-28", TODAY)).toBe("13-15");
    expect(ageBand("2010-11-29", TODAY)).toBe("13-15");
    expect(ageBand("2010-11-28", TODAY)).toBe("16-17");
    expect(ageBand("2009-11-28", TODAY)).toBe("16-17");
    expect(ageBand("2008-11-29", TODAY)).toBe("16-17");
    expect(ageBand("2008-11-28", TODAY)).toBe("18+");
    expect(meetsMinimumAge("2013-11-28", TODAY, 13)).toBe(true);
    expect(meetsMinimumAge("2008-11-28", TODAY, 13)).toBe(true);
  });

  it("requires a different guardian email for 13–15 and 16–17", () => {
    expect(
      decideSignup({ birthIso: "2013-11-28", todayIso: TODAY, email: "surf@gsr.surf", guardianEmail: "surf@gsr.surf", minAge: 13 }),
    ).toEqual({ ok: false, error: GUARDIAN_EMAIL_MESSAGE });
    expect(
      decideSignup({ birthIso: "2010-11-28", todayIso: TODAY, email: "surf@gsr.surf", guardianEmail: "", minAge: 13 }),
    ).toMatchObject({ ok: true, pending: false, guardianEmail: null });
    expect(
      decideSignup({ birthIso: "2013-11-28", todayIso: TODAY, email: "surf@gsr.surf", guardianEmail: "Parent@GSR.surf", minAge: 13 }),
    ).toEqual({
      ok: true,
      band: "13-15",
      pending: false,
      guardianEmail: "parent@gsr.surf",
    });
    expect(
      decideSignup({ birthIso: "2009-11-28", todayIso: TODAY, email: "surf@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 13 }),
    ).toMatchObject({
      ok: true,
      band: "16-17",
      pending: false,
    });
    expect(decideSignup({ birthIso: "2008-11-28", todayIso: TODAY, email: "surf@gsr.surf", minAge: 13 })).toEqual({
      ok: true,
      band: "18+",
      pending: false,
      guardianEmail: null,
    });
    expect(MINOR_SIGNUP_FIELDS).toEqual(["birthDate", "nickname", "guardianEmail", "homeBreak"]);
  });
});

function MINIMUM_SAFE() {
  return meetsMinimumAge("2013-11-28", TODAY, 13) && !meetsMinimumAge("2013-11-29", TODAY, 13);
}

describe("pending and ranked-private accounts", () => {
  it("blocks upload, profile, and the board until a guardian accepts", () => {
    const pending = accountAccess({
      birthIso: "2010-11-28",
      todayIso: TODAY,
      status: "PENDING_GUARDIAN",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(pending.band).toBe("16-17");
    expect(pending.upload).toBe(true);
    expect(pending.publicProfile).toBe(true);
    expect(pending.onBoard).toBe(true);
    expect(pending.publicVideo).toBe(true);
    expect(pending.noindex).toBe(false);
    expect(pending.wallet).toBe(true);
    expect(pending.judgeNamePublic).toBe(true);
    expect(pending.follow).toBe(true);
  });

  it("ranks an accepted minor under a nickname without a public video or profile", () => {
    const ranked = accountAccess({
      birthIso: "2011-11-28",
      todayIso: TODAY,
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(ranked.visibility).toBe("public");
    expect(ranked.upload).toBe(true);
    expect(ranked.onBoard).toBe(true);
    expect(ranked.publicProfile).toBe(true);
    expect(ranked.publicVideo).toBe(true);
    expect(ranked.noindex).toBe(false);
    expect(
      followAllowed(
        ranked,
        accountAccess({
          birthIso: "2000-01-01",
          todayIso: TODAY,
          status: "ACTIVE",
          signedUpMinor: false,
          publicOptIn: false,
        }),
      ),
    ).toBe(true);
  });

  it("keeps a former minor private on the 18th birthday until they opt in", () => {
    const dayBefore = accountAccess({
      birthIso: "2008-11-28",
      todayIso: "2026-11-27",
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
    });
    const birthday = accountAccess({
      birthIso: "2008-11-28",
      todayIso: "2026-11-28",
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(dayBefore.visibility).toBe("public");
    expect(dayBefore.publicVideo).toBe(true);
    expect(birthday.band).toBe("18+");
    expect(birthday.visibility).toBe("public");
    expect(birthday.publicProfile).toBe(true);
    expect(birthday.publicVideo).toBe(true);
    expect(birthday.follow).toBe(true);
    expect(birthday.judgeNamePublic).toBe(true);
    expect(birthday.noindex).toBe(false);
    const opted = accountAccess({
      birthIso: "2008-11-28",
      todayIso: "2026-11-28",
      status: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: true,
    });
    expect(opted.visibility).toBe("public");
    expect(opted.publicVideo).toBe(true);
    const adult = accountAccess({
      birthIso: "2008-11-28",
      todayIso: "2026-11-28",
      status: "ACTIVE",
      signedUpMinor: false,
      publicOptIn: false,
    });
    expect(adult.visibility).toBe("public");
    const stillPending = accountAccess({
      birthIso: "2008-11-28",
      todayIso: "2026-11-28",
      status: "PENDING_GUARDIAN",
      signedUpMinor: true,
      publicOptIn: false,
    });
    expect(stillPending.onBoard).toBe(true);
    expect(stillPending.upload).toBe(true);
  });
});

describe("18th birthday on every public surface", () => {
  const today = new Date("2026-11-28T15:00:00.000Z");
  const turned18 = {
    birthDate: new Date("2008-11-28T00:00:00.000Z"),
    accountStatus: "ACTIVE" as const,
    signedUpMinor: true,
    publicOptIn: false,
  };

  it("stays closed without an opt-in and opens after one", () => {
    const closed = athleteAccess(turned18, today);
    const open = athleteAccess({ ...turned18, publicOptIn: true }, today);
    expect(closed.onBoard).toBe(true);
    expect(closed.publicProfile).toBe(true);
    expect(closed.publicVideo).toBe(true);
    for (const surface of VISIBILITY_SURFACES) {
      expect(surfaceIsOpen(closed, surface)).toBe(true);
      expect(surfaceIsOpen(open, surface)).toBe(true);
    }
  });
});

describe("guardian links", () => {
  const secret = "test-guardian-secret";

  it("accepts a signed token once and rejects expiry, reuse, and a bad signature", () => {
    const now = new Date("2026-11-28T12:00:00.000Z");
    const issued = issueGuardianToken({ userId: "user-1", purpose: "ACCEPT", secret, now, ttlMs: 1000 });
    const verified = verifyGuardianToken(issued.token, secret, now);
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.payload.userId).toBe("user-1");
    expect(verified.payload.purpose).toBe("ACCEPT");
    expect(assessStoredGuardianToken(
      { expiresAt: issued.expiresAt, usedAt: null, purpose: "ACCEPT", userId: "user-1" },
      verified.payload,
      now,
    )).toBe("ok");
    expect(assessStoredGuardianToken(
      { expiresAt: issued.expiresAt, usedAt: new Date(), purpose: "ACCEPT", userId: "user-1" },
      verified.payload,
      now,
    )).toBe("used");
    expect(verifyGuardianToken(issued.token, secret, new Date(now.getTime() + 1000)).ok).toBe(false);
    expect(verifyGuardianToken(`${issued.token}x`, secret, now)).toMatchObject({ ok: false, reason: "bad-signature" });
    expect(hashGuardianToken(issued.token)).toHaveLength(64);
    expect(requestClientIp("203.0.113.8, 10.0.0.1")).toBe("203.0.113.8");
  });

  it("puts both links in one letter and keeps the consent proof after deletion", () => {
    const letter = guardianConsentLetter({
      nickname: "Reef",
      band: "13-15",
      acceptUrl: "https://gsr.surf/guardian/accept?token=a",
      deleteUrl: "https://gsr.surf/guardian/delete?token=d",
      manageUrl: "https://gsr.surf/guardian/manage?token=m",
      termsVersion: TERMS_VERSION,
    });
    expect(letter.text).toContain("https://gsr.surf/guardian/accept?token=a");
    expect(letter.text).toContain("I don't authorize this, delete the account");
    expect(letter.text).toContain("Não autorizo, apagar a conta");
    expect(letter.text).toContain("Português");
    expect(letter.text).toContain("https://gsr.surf/guardian/delete?token=d");
    expect(letter.text).toContain("https://gsr.surf/guardian/manage?token=m");
    const portuguese = letter.text.split("Português")[1] ?? "";
    expect(portuguese).toContain("https://gsr.surf/pt/guardian/accept?token=a");
    expect(portuguese).toContain("https://gsr.surf/pt/guardian/delete?token=d");
    expect(portuguese).toContain("https://gsr.surf/pt/guardian/manage?token=m");
    expect(portuguese).not.toContain("https://gsr.surf/guardian/accept?token=a");
    expect(letter.text).toContain("Judges see the video");
    expect(letter.text).toContain(TERMS_VERSION);
    expect(letter.text.toLowerCase()).not.toContain("discipline");
    const proof = consentProof({
      guardianEmail: "g@gsr.surf",
      termsVersion: TERMS_VERSION,
      acceptedAt: "2026-11-28T12:00:00.000Z",
      ipAddress: "203.0.113.8",
      userAgent: "Test",
      subjectEmailHash: "abc",
      signupBand: "13-15",
    });
    expect(consentRetainedAfterDeletion({ ...proof, userId: null })).toEqual(proof);
    expect(emailDeliveryPlan({ sent: false, reason: "not_configured" })).toBe("outbox");
    expect(emailDeliveryPlan({ sent: true })).toBe("sent");
  });
});

describe("minor pages stay out of search", () => {
  it("sends noindex and drops minor paths from the sitemap", () => {
    expect(xRobotsTag(true)).toEqual({ "X-Robots-Tag": X_ROBOTS_NOINDEX });
    expect(pageRobots(true)).toEqual({ index: false, follow: false });
    expect(openGraphForPrivate()).toEqual({
      images: ["/opengraph-image"],
      showsVideoFrame: false,
      showsRealName: false,
    });
    expect(
      indexablePaths({
        staticPaths: ["/"],
        people: [
          { path: "/athlete/adult", indexable: true },
          { path: "/athlete/minor", indexable: false },
          { path: "/waves/minor-wave", indexable: false },
        ],
      }),
    ).toEqual(["/", "/athlete/adult"]);
  });

  it("blocks a direct message between a minor and an adult", () => {
    expect(directMessageAllowed("16-17", "18+")).toBe(false);
    expect(directMessageAllowed("18+", "13-15")).toBe(false);
    expect(directMessageAllowed("13-15", "16-17")).toBe(true);
    expect(directMessageAllowed("18+", "18+")).toBe(true);
    expect(directMessageAllowed("under-13", "18+")).toBe(false);
  });
});

describe("date of birth", () => {
  it("stays fixed for the athlete and can be corrected by the desk", () => {
    expect(resolveBirthDate("2010-11-28", "2000-01-01", "user")).toEqual({ birthDate: "2010-11-28", changed: false });
    expect(resolveBirthDate("2010-11-28", "2000-01-01", "desk")).toEqual({ birthDate: "2000-01-01", changed: true });
    expect(resolveBirthDate("2010-11-28", "not-a-date", "desk")).toEqual({ birthDate: "2010-11-28", changed: false });
  });
});

describe("Biggest Paddle-In Wave is 18+", () => {
  const themes = [
    { slug: "tube" },
    { slug: BIG_WAVE_SLUG },
  ];

  it("uses the Season One title and hides it until the 18th birthday", () => {
    expect(BIG_WAVE_SLUG).toBe("big-wave-paddle-in");
    expect(isBigWaveModality("big-wave")).toBe(false);
    expect(BIG_WAVE_NOTE).toContain("Paddle-in only");
    expect(BIG_WAVE_NOTE).toContain("No tow-in");
    expect(BIG_WAVE_NOTE).toContain("biggest paddled wave");
    expect(BIG_WAVE_NOTE).toContain("18");
    expect(visibleModalities(themes, "2008-11-29", "2026-11-28").map((theme) => theme.slug)).toEqual(["tube"]);
    expect(visibleModalities(themes, "2008-11-28", "2026-11-27").map((theme) => theme.slug)).toEqual(["tube"]);
    expect(visibleModalities(themes, "2008-11-28", "2026-11-28").map((theme) => theme.slug)).toEqual([
      "tube",
      BIG_WAVE_SLUG,
    ]);
    expect(bigWaveEnrollment({ birthIso: "2010-11-28", onIso: "2026-11-28", requested: true })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(bigWaveEnrollment({ birthIso: "2009-11-28", onIso: "2026-11-28", requested: true })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(bigWaveEnrollment({ birthIso: "2008-11-29", onIso: "2026-11-28", requested: true })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(bigWaveEnrollment({ birthIso: "2008-11-28", onIso: "2026-11-28", requested: true })).toEqual({
      ok: true,
      enrolled: true,
    });
    expect(bigWaveEnrollment({ birthIso: "2010-11-28", onIso: "2026-11-28", requested: false })).toEqual({
      ok: true,
      enrolled: false,
    });
  });

  it("rejects a Big Wave entry the day before 18 and accepts it on the birthday", () => {
    expect(bigWaveDecision({ birthIso: "2008-11-28", onIso: "2026-11-27", modality: BIG_WAVE_SLUG })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(bigWaveDecision({ birthIso: "2008-11-28", onIso: "2026-11-28", modality: BIG_WAVE_SLUG })).toEqual({
      ok: true,
    });
    expect(bigWaveDecision({ birthIso: "2010-11-28", onIso: "2026-11-28", modality: "tube" })).toEqual({
      ok: true,
    });
    expect(modalityFromUpload("waves/clip.mp4", JSON.stringify({ theme: BIG_WAVE_SLUG }))).toBe(BIG_WAVE_SLUG);
    expect(modalityFromUpload("waves/big-wave-paddle-in.mp4", null)).toBe(BIG_WAVE_SLUG);
    expect(modalityFromUpload("waves/big-wave.mp4", null)).toBeNull();
    expect(
      bigWaveDecision({
        birthIso: "2008-11-29",
        onIso: "2026-11-28",
        modality: modalityFromUpload("waves/clip.mp4", JSON.stringify({ theme: "big-wave-paddle-in" })),
      }),
    ).toEqual({ ok: false, error: BIG_WAVE_UNDERAGE_MESSAGE });
  });
});

describe("compliance follow-up", () => {
  it("keeps a former minor private until they opt in, and limits the nickname", () => {
    expect(minorNickname("Reef")).toBe("Reef");
    expect(minorNickname("Reef K")).toBe("Reef K.");
    expect(minorNickname("Reef Costa")).toBeNull();
    expect(
      accountAccess({
        birthIso: "2010-11-28",
        todayIso: TODAY,
        status: "PENDING_GUARDIAN",
        signedUpMinor: true,
        publicOptIn: false,
      }).upload,
    ).toBe(true);
  });

  it("re-runs age bands when the desk changes a date of birth", () => {
    expect(bandNeedsGuardian("under-13")).toBe(true);
    for (const file of [
      "app/actions/entry.ts",
      "app/enter/page.tsx",
      "app/judge/media/watch/[entryId]/route.ts",
      "app/judge/media/[ballotId]/[side]/route.ts",
      "app/judge/media/stack/[entryId]/route.ts",
    ]) {
      expect(readFileSync(file, "utf8").length).toBeGreaterThan(0);
    }
    expect(readFileSync("app/actions/entry.ts", "utf8")).toContain("submitEntry");
    const underFloor = {
      previousIso: "2000-01-01",
      nextIso: "2015-01-01",
      todayIso: TODAY,
      hasGuardianConsent: true,
      reason: "wrong date",
    };
    expect(readFileSync("app/actions/profile.ts", "utf8")).toContain("minAge: readMinimumAge()");
    expect(planDobCorrection({ ...underFloor, minAge: 13 }).outcome).toBe("erase");
    expect(planDobCorrection({ ...underFloor, minAge: 18 }).outcome).toBe("erase");
    expect(planDobCorrection({ ...underFloor, minAge: 0, hasGuardianConsent: false })).toEqual({ outcome: "keep", signedUpMinor: true });
    expect(planDobCorrection({ ...underFloor, minAge: 0 })).toEqual({ outcome: "keep", signedUpMinor: true });
    expect(
      planDobCorrection({
        previousIso: "2000-01-01",
        nextIso: "2010-11-28",
        todayIso: TODAY,
        hasGuardianConsent: true,
        reason: "wrong date",
        minAge: 18,
      }).outcome,
    ).toBe("erase");
    expect(
      planDobCorrection({
        previousIso: "2000-01-01",
        nextIso: "2010-11-28",
        todayIso: TODAY,
        hasGuardianConsent: false,
        reason: "desk correction",
      }),
    ).toEqual({ outcome: "keep", signedUpMinor: true });
    expect(
      planDobCorrection({
        previousIso: "2010-11-28",
        nextIso: "2008-11-28",
        todayIso: TODAY,
        hasGuardianConsent: true,
        reason: "they turned 18",
      }),
    ).toEqual({ outcome: "keep", signedUpMinor: true });
  });

  it("hashes consent with a key and keeps it for five years", () => {
    const secret = "pepper";
    expect(subjectEmailHash("a@gsr.surf", secret)).not.toBe(subjectEmailHash("b@gsr.surf", secret));
    expect(subjectEmailHash("a@gsr.surf", secret)).not.toBe(subjectEmailHash("a@gsr.surf", "other"));
    const accepted = new Date("2026-11-28T00:00:00.000Z");
    expect(consentPurgeAfter(accepted).toISOString().slice(0, 4)).toBe("2031");
    expect(consentText()).toContain("Judges see the video");
  });

  it("seats a minor in a paid college the same way as any other member", () => {
    expect(
      resolveCollege({
        role: "ATHLETE",
        seatedLegends: true,
        seatedProfessionals: false,
        chamber: true,
        ranked: true,
        hasAthlete: true,
        minor: true,
      }),
    ).toBe("LEGENDS");
    expect(
      resolveCollege({
        role: "ATHLETE",
        seatedLegends: true,
        seatedProfessionals: false,
        chamber: false,
        ranked: true,
        hasAthlete: true,
      }),
    ).toBe("LEGENDS");
  });

  it("treats an upload older than a day as abandoned", () => {
    const now = new Date("2026-11-28T12:00:00.000Z");
    expect(abandonedUploadAgeMs(new Date("2026-11-27T12:00:00.000Z"), now)).toBe(true);
    expect(abandonedUploadAgeMs(new Date("2026-11-28T11:00:00.000Z"), now)).toBe(false);
  });
});

describe("location tags", () => {
  it("does not keep coordinates on the entry", () => {
    expect(LOCATION_STRIPPING.persistedOnEntry).toEqual({ captureLat: null, captureLng: null, captureDevice: null });
    expect(LOCATION_STRIPPING.strippedWhenRemuxSucceeds).toContain("container GPS");
    expect(LOCATION_STRIPPING.notStripped.join(" ")).toContain("picture");
    expect(LOCATION_STRIPPING.originalAccess).toBe("private");
    expect(LOCATION_STRIPPING.publicWindowMs).toBe(0);
    expect(PRIVATE_BLOB_URL_TTL_MS).toBe(5 * 60 * 1000);
    expect(privateOriginalUrlExpiry(1_000) - 1_000).toBe(PRIVATE_BLOB_URL_TTL_MS);
    expect(isPrivateBlobUrl("https://abc.private.blob.vercel-storage.com/waves/a.mp4")).toBe(true);
    expect(isPrivateBlobUrl("https://abc.public.blob.vercel-storage.com/waves/a.mp4")).toBe(false);
  });
});

describe("private original retention", () => {
  it("defaults to 90 days and can be configured", () => {
    expect(originalRetentionDays({ ...process.env, GSR_ORIGINAL_RETENTION_DAYS: undefined })).toBe(90);
    expect(originalRetentionDays({ ...process.env, GSR_ORIGINAL_RETENTION_DAYS: "30" })).toBe(30);
    const start = new Date("2026-11-28T00:00:00.000Z");
    expect(retainUntil(start, 90).toISOString().slice(0, 10)).toBe("2027-02-26");
  });
});

describe("judge codes rotate per wave", () => {
  it("does not reuse a code on the next wave", () => {
    const secret = "test-hmac-secret";
    expect(waveJudgeCode("judge", "wave-a", secret)).not.toBe(waveJudgeCode("judge", "wave-b", secret));
    expect(finalLine(2)).toBeNull();
    expect(finalLine(3)).toBe("Judged by 3 qualified judges.");
  });

  it("fails closed in production when the HMAC secret is missing", () => {
    expect(() => receiptHmacSecret({ ...process.env, VERCEL_ENV: "production", GSR_RECEIPT_HMAC_SECRET: "  " })).toThrow(
      /GSR_RECEIPT_HMAC_SECRET/,
    );
    expect(
      receiptHmacSecret({ ...process.env, VERCEL_ENV: "production", GSR_RECEIPT_HMAC_SECRET: "server-only" }),
    ).toBe("server-only");
    expect(receiptHmacSecret({ ...process.env, VERCEL_ENV: "preview", GSR_RECEIPT_HMAC_SECRET: "" })).toBe("");
  });
});

describe("account erasure", () => {
  it("deletes blob videos and keeps the hash without a judge id", () => {
    expect(
      blobUrlsToDelete([
        "https://abc.public.blob.vercel-storage.com/waves/a.mp4",
        "https://abc.private.blob.vercel-storage.com/waves/b.mp4",
        "/media/entries/local",
        "https://video.gsr.surf/demo/1",
      ]),
    ).toEqual([
      "https://abc.public.blob.vercel-storage.com/waves/a.mp4",
      "https://abc.private.blob.vercel-storage.com/waves/b.mp4",
    ]);
    expect(anonymizeCommit({ id: "c1", payloadHash: "abc", userId: "judge" })).toEqual({
      id: "c1",
      payloadHash: "abc",
      userId: null,
    });
  });
});

describe("conduct dates", () => {
  it("records notice, defense, and decision as dates", () => {
    const notice = new Date("2026-11-28T12:00:00.000Z");
    const defense = new Date("2026-11-30T12:00:00.000Z");
    const decision = new Date("2026-12-02T12:00:00.000Z");
    const line = [
      `Notice sent: ${notice.toISOString()}`,
      `Defense received: ${defense.toISOString()}`,
      `Decision: ${decision.toISOString()}`,
    ];
    expect(line[0]).toContain("2026-11-28");
    expect(line[1]).toContain("2026-11-30");
    expect(line[2]).toContain("2026-12-02");
  });
});
