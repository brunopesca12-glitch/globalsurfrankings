import { describe, expect, it } from "vitest";
import { birthIsoForAge, decideSignup } from "@/lib/age";
import { bigWaveDecision, BIG_WAVE_SLUG, BIG_WAVE_UNDERAGE_MESSAGE } from "@/lib/big-wave";
import { guardiansOpen, parseMinimumAge, underageMessage } from "@/lib/min-age";
import { athleteAccess, surfaceIsOpen } from "@/lib/minor-privacy";
import { SEASON_ONE } from "@/lib/seasons";

const AS_OF = SEASON_ONE.ageAsOf;

describe("GSR_MIN_AGE", () => {
  it("defaults to 13 and accepts only 13 or 18", () => {
    const warnings: string[] = [];
    const warn = (message: string) => warnings.push(message);
    expect(parseMinimumAge(undefined, warn)).toBe(13);
    expect(parseMinimumAge("  ", warn)).toBe(13);
    expect(parseMinimumAge("13", warn)).toBe(13);
    expect(parseMinimumAge("18", warn)).toBe(18);
    expect(warnings).toEqual([]);
    expect(parseMinimumAge("17", warn)).toBe(18);
    expect(parseMinimumAge("0", warn)).toBe(18);
    expect(parseMinimumAge("abc", warn)).toBe(18);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toMatch(/GSR_MIN_AGE/);
    expect(guardiansOpen(13)).toBe(true);
    expect(guardiansOpen(18)).toBe(false);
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
