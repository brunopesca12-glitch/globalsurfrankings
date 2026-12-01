import { describe, expect, it } from "vitest";
import { accountAgeGate, birthIsoForAge, decideSignup, signupCollectsGuardian } from "@/lib/age";
import { bigWaveDecision, BIG_WAVE_SLUG, BIG_WAVE_UNDERAGE_MESSAGE } from "@/lib/big-wave";
import { verdictMailAllowed } from "@/lib/monday";
import { guardiansOpen, parseMinimumAge, underageMessage } from "@/lib/min-age";
import { athleteAccess, surfaceIsOpen } from "@/lib/minor-privacy";
import { seedRoster, skipSeedLine } from "@/lib/seed-roster";
import { qaFixturePlan, QA_ACCEPTED_EMAIL, QA_PENDING_EMAIL } from "../prisma/qa-fixtures";
import { SEASON_ONE } from "@/lib/seasons";

const AS_OF = SEASON_ONE.ageAsOf;

describe("GSR_MIN_AGE", () => {
  it("treats empty, 0, none, and nenhum as 13, and an invalid value as 18", () => {
    const warnings: string[] = [];
    const warn = (message: string) => warnings.push(message);
    expect(parseMinimumAge(undefined, warn)).toBe(13);
    expect(parseMinimumAge(null, warn)).toBe(13);
    expect(parseMinimumAge("", warn)).toBe(13);
    expect(parseMinimumAge("  ", warn)).toBe(13);
    expect(parseMinimumAge("0", warn)).toBe(13);
    expect(parseMinimumAge("00", warn)).toBe(13);
    expect(parseMinimumAge("none", warn)).toBe(13);
    expect(parseMinimumAge("NONE", warn)).toBe(13);
    expect(parseMinimumAge("nenhum", warn)).toBe(13);
    expect(parseMinimumAge("Nenhum", warn)).toBe(13);
    expect(parseMinimumAge("13", warn)).toBe(13);
    expect(parseMinimumAge("18", warn)).toBe(18);
    expect(warnings).toEqual([]);
    expect(parseMinimumAge("abc", warn)).toBe(18);
    expect(parseMinimumAge("12", warn)).toBe(18);
    expect(parseMinimumAge("14", warn)).toBe(18);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toMatch(/GSR_MIN_AGE/);
    expect(warnings[0]).toContain("so the minimum age is 18");
    expect(guardiansOpen(13)).toBe(true);
    expect(guardiansOpen(18)).toBe(false);
  });

  it("refuses an under-13 signup at floor 13 and does not ask for a guardian", () => {
    const child = birthIsoForAge(12, AS_OF);
    const teen = birthIsoForAge(15, AS_OF);
    expect(decideSignup({ birthIso: child, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 13 })).toEqual({
      ok: false,
      error: underageMessage(13),
    });
    expect(signupCollectsGuardian("under-13", 13)).toBe(false);
    expect(signupCollectsGuardian("13-15", 13)).toBe(true);
    expect(
      decideSignup({ birthIso: teen, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 13 }),
    ).toMatchObject({ ok: true, pending: true, band: "13-15" });
    expect(decideSignup({ birthIso: child, todayIso: AS_OF, email: "a@gsr.surf", minAge: 18 }).ok).toBe(false);
    expect(signupCollectsGuardian("under-13", 18)).toBe(false);
    expect(signupCollectsGuardian("under-13", 0)).toBe(true);
  });

  it("keeps ages 13 to 17 on the guardian path when the floor is 13, measured on 31 October 2027", () => {
    expect(AS_OF).toBe("2027-10-31");
    const turned13 = birthIsoForAge(13, AS_OF);
    const still12 = birthIsoForAge(12, AS_OF);
    const turned18 = birthIsoForAge(18, AS_OF);
    expect(decideSignup({ birthIso: still12, todayIso: AS_OF, email: "a@gsr.surf", minAge: 13 })).toEqual({
      ok: false,
      error: underageMessage(13),
    });
    expect(
      decideSignup({ birthIso: turned13, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 13 }),
    ).toMatchObject({ ok: true, pending: true, band: "13-15" });
    expect(decideSignup({ birthIso: turned18, todayIso: AS_OF, email: "a@gsr.surf", minAge: 13 })).toEqual({
      ok: true,
      band: "18+",
      pending: false,
      guardianEmail: null,
    });
  });

  it("uses readMinimumAge when decideSignup is not given a floor", () => {
    const previous = process.env.GSR_MIN_AGE;
    const turned17 = birthIsoForAge(17, AS_OF);
    process.env.GSR_MIN_AGE = "18";
    expect(decideSignup({ birthIso: turned17, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf" })).toEqual({
      ok: false,
      error: underageMessage(18),
    });
    delete process.env.GSR_MIN_AGE;
    expect(decideSignup({ birthIso: turned17, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf" })).toMatchObject({
      ok: true,
      pending: true,
      band: "16-17",
    });
    const child = birthIsoForAge(12, AS_OF);
    expect(decideSignup({ birthIso: child, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf" })).toEqual({
      ok: false,
      error: underageMessage(13),
    });
    if (previous === undefined) delete process.env.GSR_MIN_AGE;
    else process.env.GSR_MIN_AGE = previous;
  });

  it("blocks everyone under 18 when the floor is 18, and Biggest Paddle-In Wave stays 18+", () => {
    const turned17 = birthIsoForAge(17, AS_OF);
    const turned18 = birthIsoForAge(18, AS_OF);
    const turned13 = birthIsoForAge(13, AS_OF);
    expect(decideSignup({ birthIso: turned17, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 18 })).toEqual({
      ok: false,
      error: underageMessage(18),
    });
    expect(decideSignup({ birthIso: turned13, todayIso: AS_OF, email: "a@gsr.surf", minAge: 18 }).ok).toBe(false);
    expect(decideSignup({ birthIso: turned18, todayIso: AS_OF, email: "a@gsr.surf", minAge: 18 })).toEqual({
      ok: true,
      band: "18+",
      pending: false,
      guardianEmail: null,
    });
    expect(bigWaveDecision({ birthIso: turned17, onIso: AS_OF, modality: BIG_WAVE_SLUG })).toEqual({
      ok: false,
      error: BIG_WAVE_UNDERAGE_MESSAGE,
    });
    expect(bigWaveDecision({ birthIso: turned18, onIso: AS_OF, modality: BIG_WAVE_SLUG })).toEqual({ ok: true });
    const child = birthIsoForAge(8, AS_OF);
    expect(decideSignup({ birthIso: child, todayIso: AS_OF, email: "a@gsr.surf", guardianEmail: "g@gsr.surf", minAge: 0 })).toMatchObject({
      ok: true,
      pending: true,
      band: "under-13",
    });
    expect(accountAgeGate({ birthIso: child, todayIso: AS_OF, minAge: 0 })).toEqual({ ok: true });
    expect(bigWaveDecision({ birthIso: child, onIso: AS_OF, modality: BIG_WAVE_SLUG }).ok).toBe(false);
    expect(bigWaveDecision({ birthIso: turned18, onIso: AS_OF, modality: BIG_WAVE_SLUG })).toEqual({ ok: true });
  });
});

describe("18 mode gates", () => {
  const today = "2027-10-31";

  it("blocks entry and upload for anyone under 18", () => {
    const minor = birthIsoForAge(16, today);
    const adult = birthIsoForAge(18, today);
    expect(accountAgeGate({ birthIso: minor, todayIso: today, minAge: 18 })).toEqual({
      ok: false,
      error: underageMessage(18),
    });
    expect(accountAgeGate({ birthIso: adult, todayIso: today, minAge: 18 })).toEqual({ ok: true });
    expect(accountAgeGate({ birthIso: minor, todayIso: today, minAge: 13 })).toEqual({ ok: true });
  });

  it("skips Ana Luz and the QA minors, including waves, judge duty, and guardian rows", () => {
    const roster = seedRoster(
      [
        { email: "ana.luz@gsr.surf", slug: "ana-luz", birthDate: "2011-05-05", duty: true },
        { email: "marina.alves@gsr.surf", slug: "marina-alves", birthDate: "1998-02-02", duty: true },
      ],
      today,
      18,
    );
    expect(roster.skipped.map((person) => person.slug)).toEqual(["ana-luz"]);
    expect(roster.kept.map((person) => person.slug)).toEqual(["marina-alves"]);
    expect(skipSeedLine(roster.skipped[0]!)).toContain("ana.luz@gsr.surf");
    expect(skipSeedLine(roster.skipped[0]!)).toContain("judge duty");
    expect(skipSeedLine(roster.skipped[0]!)).toContain("no wave");
    expect(skipSeedLine(roster.skipped[0]!)).toContain("no guardian row");
    expect(seedRoster(roster.skipped, today, 13).kept).toHaveLength(1);
    const skippedQa = qaFixturePlan(18);
    expect(skippedQa.create).toBe(false);
    expect(skippedQa.lines.join(" ")).toContain(QA_PENDING_EMAIL);
    expect(skippedQa.lines.join(" ")).toContain(QA_ACCEPTED_EMAIL);
    expect(skippedQa.lines.join(" ")).toContain("guardian row");
    expect(qaFixturePlan(13).create).toBe(true);
  });

  it("keeps Monday mail away from under-18 surfers and from minors without consent", () => {
    const minor = birthIsoForAge(16, today);
    const adult = birthIsoForAge(30, today);
    expect(verdictMailAllowed({ birthIso: minor, hasAcceptedConsent: true, todayIso: today, minAge: 18 })).toBe(false);
    expect(verdictMailAllowed({ birthIso: minor, hasAcceptedConsent: false, todayIso: today, minAge: 13 })).toBe(false);
    expect(verdictMailAllowed({ birthIso: minor, hasAcceptedConsent: true, todayIso: today, minAge: 13 })).toBe(true);
    expect(verdictMailAllowed({ birthIso: adult, hasAcceptedConsent: false, todayIso: today, minAge: 18 })).toBe(true);
    expect(verdictMailAllowed({ birthIso: null, hasAcceptedConsent: true, todayIso: today, minAge: 13 })).toBe(false);
  });
});

describe("verdict receipt", () => {
  const asOf = new Date("2027-10-31T15:00:00.000Z");

  function subject(years: number, flags: { signedUpMinor: boolean; publicOptIn: boolean }) {
    return athleteAccess(
      {
        birthDate: new Date(`${birthIsoForAge(years, AS_OF)}T00:00:00.000Z`),
        accountStatus: "ACTIVE",
        signedUpMinor: flags.signedUpMinor,
        publicOptIn: flags.publicOptIn,
      },
      asOf,
    );
  }

  it("hides a minor and a former minor who has not opted in, and shows a public athlete", () => {
    expect(surfaceIsOpen(subject(15, { signedUpMinor: true, publicOptIn: false }), "receipt")).toBe(false);
    expect(surfaceIsOpen(subject(18, { signedUpMinor: true, publicOptIn: false }), "receipt")).toBe(false);
    expect(surfaceIsOpen(subject(18, { signedUpMinor: true, publicOptIn: true }), "receipt")).toBe(true);
    expect(surfaceIsOpen(subject(18, { signedUpMinor: false, publicOptIn: false }), "receipt")).toBe(true);
  });
});
