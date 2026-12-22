import { describe, expect, it } from "vitest";
import { includeBirthDateEncInArgs, openBirthDatesInResult } from "@/lib/dob-prisma";
import { encryptBirthDate } from "@/lib/dob-crypto";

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
});
