import { describe, expect, it } from "vitest";
import { includeBirthDateEncInArgs, openBirthDatesInResult, sealBirthDatesInArgs } from "@/lib/dob-prisma";
import { encryptBirthDate } from "@/lib/dob-crypto";

describe("birth date writes", () => {
  it("seals an athlete update that carries only birthDate", () => {
    const args = { data: { birthDate: new Date("2012-05-04T00:00:00.000Z") } };
    sealBirthDatesInArgs(args, "Athlete");
    expect((args.data.birthDate as Date).toISOString().slice(0, 10)).toBe("1970-01-01");
    expect(String((args.data as { birthDateEnc?: string }).birthDateEnc)).toMatch(/^enc:v1:/);
  });

  it("seals a nested athlete birth date from a user update", () => {
    const args = { data: { athlete: { update: { birthDate: new Date("2011-06-06T00:00:00.000Z") } } } };
    sealBirthDatesInArgs(args, "User");
    const updated = args.data.athlete.update as { birthDate: Date; birthDateEnc?: string };
    expect(updated.birthDate.toISOString().slice(0, 10)).toBe("1970-01-01");
    expect(String(updated.birthDateEnc)).toMatch(/^enc:v1:/);
  });
});

describe("birth date reads", () => {
  it("adds birthDateEnc when a select asks only for birthDate, including nested selects", () => {
    const args = {
      select: {
        birthDate: true,
        athlete: { select: { birthDate: true, slug: true } },
      },
    };
    const marks = includeBirthDateEncInArgs(args);
    expect(args.select).toMatchObject({ birthDate: true, birthDateEnc: true });
    expect(args.select.athlete.select).toMatchObject({ birthDate: true, birthDateEnc: true, slug: true });
    expect(marks.added).toBe(true);
  });

  it("decrypts a select that omitted birthDateEnc and does not return the ciphertext", () => {
    const args = { select: { birthDate: true } };
    const marks = includeBirthDateEncInArgs(args);
    const opened = openBirthDatesInResult(
      { birthDate: null, birthDateEnc: encryptBirthDate("2012-05-04") },
      marks,
    ) as { birthDate: Date; birthDateEnc?: string };
    expect(opened.birthDate.toISOString().slice(0, 10)).toBe("2012-05-04");
    expect(opened.birthDateEnc).toBeUndefined();
  });

  it("does not add birthDate when only birthDateEnc was selected", () => {
    const opened = openBirthDatesInResult({ birthDateEnc: encryptBirthDate("2012-05-04") }) as {
      birthDate?: Date;
      birthDateEnc: string;
    };
    expect(opened.birthDate).toBeUndefined();
    expect(opened.birthDateEnc.startsWith("enc:v1:")).toBe(true);
  });
});
