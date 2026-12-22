import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { judgeIsUnder18, minorJudgeCode, publicJudgeLabel } from "@/lib/public-log/judge-name";

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(tsx|ts)$/.test(name)) out.push(full);
  }
  return out;
}

const REMOVED = [
  "code for each judge",
  "not the judge's name",
  "código para cada juiz",
  "não é o nome do juiz",
  "anchor it publicly later",
  "banked waves",
  "semanas acumuladas",
  "must post",
  "precisa postar",
  "Bruno's example",
  "Exemplo do Bruno",
  "What are the Eye levels?",
  "the eye score at the time of the vote",
  "a nota do juiz no momento do voto",
  "Mean eye score",
  "Art. 55",
  "São Paulo time",
];

describe("public copy no longer contradicts the current rules", () => {
  const sources = ["app", "components"].flatMap(walk).map((file) => readFileSync(file, "utf8"));

  it("has zero occurrences of the retired phrases", () => {
    const blob = sources.join("\n");
    for (const phrase of REMOVED) expect(blob, phrase).not.toContain(phrase);
  });

  it("keeps the minor judging-name sentence in the terms", () => {
    expect(readFileSync("app/terms/page.tsx", "utf8")).toContain("a judge under 18 appears only by code");
    expect(readFileSync("components/pt/Pages.tsx", "utf8")).toContain("pelo código");
  });
});

describe("a judge under 18 is opened under a stable code", () => {
  const secret = "test-pepper";
  const minor = {
    userId: "user_minor_9f3a",
    slug: "teen-slug",
    name: "Teen Judge",
    birthDate: new Date("2012-06-01"),
    signedUpMinor: true,
    on: new Date("2026-12-16T15:00:00.000Z"),
    secret,
  };
  const adult = {
    ...minor,
    userId: "user_adult_11",
    slug: "adult-slug",
    name: "Adult Judge",
    birthDate: new Date("1990-01-01"),
    signedUpMinor: false,
  };

  it("is stable per judge and does not carry a name, slug, id or email", () => {
    const code = minorJudgeCode(minor.userId, secret);
    expect(code).toBe(minorJudgeCode(minor.userId, secret));
    expect(code).not.toBe(minorJudgeCode(adult.userId, secret));
    expect(code).toMatch(/^J-[0-9A-F]{16}$/);
    expect(code).not.toContain(minor.userId);
    expect(code).not.toContain(minor.slug);
    expect(code).not.toContain(minor.name);
    expect(code).not.toContain("teen@example.com");
    expect(publicJudgeLabel(minor)).toBe(code);
    expect(publicJudgeLabel(adult)).toBe("adult-slug");
  });

  it("uses age when the birth date is known, and hides the name when it is not", () => {
    expect(judgeIsUnder18({ birthDate: minor.birthDate, signedUpMinor: false, on: minor.on })).toBe(true);
    expect(judgeIsUnder18({ birthDate: adult.birthDate, signedUpMinor: true, on: minor.on })).toBe(false);
    expect(judgeIsUnder18({ birthDate: null, signedUpMinor: true, on: minor.on })).toBe(true);
    expect(judgeIsUnder18({ birthDate: null, signedUpMinor: false, on: minor.on })).toBe(true);
    expect(publicJudgeLabel({ ...adult, signedUpMinor: true })).toBe("adult-slug");
    expect(publicJudgeLabel({ ...minor, birthDate: null })).toBe(minorJudgeCode(minor.userId, secret));
    expect(publicJudgeLabel({ ...adult, birthDate: null, signedUpMinor: false })).toBe(minorJudgeCode(adult.userId, secret));
  });
});
