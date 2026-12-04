import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RegisterForm } from "@/components/RegisterForm";
import { BIRTH_DATE_MESSAGE, GUARDIAN_EMAIL_MESSAGE, birthIsoForAge, saoPauloToday } from "@/lib/age";
import { COUNTRY_CODES, countryOptions } from "@/lib/countries";
import { copy } from "@/lib/i18n";
import { TERMS_REQUIRED } from "@/lib/legal";
import { UNDERAGE_AT_13, UNDERAGE_AT_18, underageMessage } from "@/lib/min-age";
import { NICKNAME_MESSAGE } from "@/lib/nickname";
import {
  CHECK_FIELDS,
  COUNTRY_REQUIRED,
  EMAIL_TAKEN,
  GENDER_REQUIRED,
  GUARDIAN_UNDER_18,
  RULES_REQUIRED,
  SIGN_IN_FAILED,
  WALLET_MISMATCH,
  isSignupCountry,
  signupFieldValues,
  signupShownError,
  type SignupFieldValues,
} from "@/lib/signup-form";
import type { FormState } from "@/app/actions/auth";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("@/app/actions/auth", () => ({
  register: async () => ({ error: null }),
}));

const today = saoPauloToday();
const adult = birthIsoForAge(30, today);
const minor = birthIsoForAge(15, today);
const child = birthIsoForAge(10, today);

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

function form(props: { minAge: 0 | 13 | 18; locale?: "en" | "pt"; initialState?: FormState }) {
  const locale = props.locale ?? "en";
  return html(createElement(RegisterForm, { ...props, locale, countries: countryOptions(locale) }));
}

function block(markup: string, name: string): string {
  const match = markup.match(new RegExp(`<(input|select)(?=[^>]*name="${name}")[^>]*>`));
  return match?.[0] ?? "";
}

function selectInner(markup: string, name: string): string {
  const match = markup.match(new RegExp(`<select(?=[^>]*name="${name}")[\\s\\S]*?</select>`));
  return match?.[0] ?? "";
}

function selectedValue(markup: string, name: string): string {
  const option = selectInner(markup, name).match(/<option[^>]*selected[^>]*>/)?.[0] ?? "";
  return option.match(/value="([^"]*)"/)?.[1] ?? "";
}

const kept: SignupFieldValues = {
  displayName: "Reef Costa",
  email: "reef@example.com",
  birthDate: adult,
  sex: "W",
  country: "PT",
  guardianEmail: "parent@example.com",
};

describe("signup field values", () => {
  it("keeps the typed fields and leaves the password out", () => {
    const form = new FormData();
    form.set("displayName", "Reef Costa");
    form.set("email", "reef@example.com");
    form.set("password", "s3cret-password");
    form.set("birthDate", adult);
    form.set("sex", "W");
    form.set("country", "pt");
    form.set("guardianEmail", "parent@example.com");
    const values = signupFieldValues(form);
    expect(values).toEqual({
      displayName: "Reef Costa",
      email: "reef@example.com",
      birthDate: adult,
      sex: "W",
      country: "PT",
      guardianEmail: "parent@example.com",
    });
    expect(values).not.toHaveProperty("password");
    expect(JSON.stringify(values)).not.toContain("s3cret-password");
  });

  it("leaves sex and country empty when the form did not send a real choice", () => {
    const blank = signupFieldValues(new FormData());
    expect(blank.sex).toBe("");
    expect(blank.country).toBe("");
    const invalid = new FormData();
    invalid.set("sex", "X");
    invalid.set("country", "eu");
    expect(signupFieldValues(invalid)).toMatchObject({ sex: "", country: "" });
    const chosen = new FormData();
    chosen.set("sex", "M");
    chosen.set("country", " br ");
    expect(signupFieldValues(chosen)).toMatchObject({ sex: "M", country: "BR" });
  });

  it("returns those fields from every register refusal and never a password", () => {
    const source = readFileSync("app/actions/auth.ts", "utf8");
    const body = source.slice(source.indexOf("export async function register"));
    expect(body).toContain("values: signupFieldValues(formData)");
    expect(body).not.toMatch(/return \{ error:/);
    expect(body).not.toMatch(/values:[^;\n]*password/);
    expect(source).toContain("return keep(formData, EMAIL_TAKEN)");
    expect(source).toContain("return keep(formData, GENDER_REQUIRED)");
    expect(source).toContain("return keep(formData, COUNTRY_REQUIRED)");
    expect(source).toContain("isSignupCountry(country)");
  });
});

describe("signup refusals in Portuguese", () => {
  const pairs = [
    [EMAIL_TAKEN, copy("pt").emailTaken, copy("en").emailTaken],
    [GENDER_REQUIRED, copy("pt").genderRequired, copy("en").genderRequired],
    [COUNTRY_REQUIRED, copy("pt").countryRequired, copy("en").countryRequired],
    [CHECK_FIELDS, copy("pt").signupCheckFields, copy("en").signupCheckFields],
    [BIRTH_DATE_MESSAGE, copy("pt").signupBirthInvalid, copy("en").signupBirthInvalid],
    [GUARDIAN_EMAIL_MESSAGE, copy("pt").signupGuardianEmail, copy("en").signupGuardianEmail],
    [NICKNAME_MESSAGE, copy("pt").signupNickname, copy("en").signupNickname],
    [GUARDIAN_UNDER_18, copy("pt").signupGuardianMinor, copy("en").signupGuardianMinor],
    [WALLET_MISMATCH, copy("pt").signupWallet, copy("en").signupWallet],
    [RULES_REQUIRED, copy("pt").signupRules, copy("en").signupRules],
    [TERMS_REQUIRED, copy("pt").signupTerms, copy("en").signupTerms],
    [SIGN_IN_FAILED, copy("pt").signupSignInFailed, copy("en").signupSignInFailed],
  ] as const;

  it("keeps the English sentence the server returns and shows Portuguese on /pt", () => {
    expect(copy("en").genderPlaceholder).toBe("Select gender");
    expect(copy("pt").genderPlaceholder).toBe("Selecione o gênero");
    expect(copy("en").countryPlaceholder).toBe("Select country");
    expect(copy("pt").countryPlaceholder).toBe("Selecione o país");
    expect(copy("en").tickAgain).toBe("Tick both boxes again.");
    expect(copy("pt").tickAgain).toBe("Marque as duas caixas de novo.");
    for (const [server, portuguese, english] of pairs) {
      expect(english).toBe(server);
      expect(signupShownError(server, "en")).toBe(server);
      expect(signupShownError(server, "pt")).toBe(portuguese);
      expect(portuguese).not.toBe(server);
    }
    expect(signupShownError(null, "pt")).toBeNull();
    expect(signupShownError(`${UNDERAGE_AT_13} Try again in an hour.`, "pt")).toBe(
      "Você precisa ter 13 anos ou mais para criar uma conta. Tente de novo em uma hora.",
    );
    expect(signupShownError(UNDERAGE_AT_18, "pt")).toBe("Você precisa ter 18 anos ou mais para criar uma conta.");
    expect(signupShownError(UNDERAGE_AT_13, "en")).toBe(UNDERAGE_AT_13);
  });
});

describe("country list", () => {
  it("uses the ISO 3166-1 alpha-2 codes and localized names", () => {
    expect(COUNTRY_CODES).toHaveLength(249);
    expect(COUNTRY_CODES).toContain("BR");
    expect(COUNTRY_CODES).not.toContain("EU");
    expect(COUNTRY_CODES).not.toContain("ZZ");
    for (const locale of ["en", "pt"] as const) {
      const options = countryOptions(locale);
      const codes = options.map((item) => item.code);
      expect(codes).toEqual(expect.arrayContaining([...COUNTRY_CODES]));
      expect(new Set(codes).size).toBe(COUNTRY_CODES.length);
    }
    expect(countryOptions("en").find((item) => item.code === "BR")?.name).toBe("Brazil");
    expect(countryOptions("pt").find((item) => item.code === "BR")?.name).toBe("Brasil");
    expect(isSignupCountry("BR")).toBe(true);
    expect(isSignupCountry("PT")).toBe(true);
    expect(isSignupCountry("EU")).toBe(false);
    expect(isSignupCountry("ZZ")).toBe(false);
    expect(isSignupCountry("")).toBe(false);
    expect(isSignupCountry("pt")).toBe(false);
  });
});

describe("sign-up form", () => {
  it("shows gender and country before a birth date is typed, with neither preselected", () => {
    const page = form({ minAge: 13 });
    const sex = selectInner(page, "sex");
    const country = selectInner(page, "country");
    expect(sex).toContain("Select gender");
    expect(sex).toContain("Men");
    expect(sex).toContain("Women");
    expect(selectedValue(page, "sex")).toBe("");
    expect(sex).not.toMatch(/<option[^>]*value="M"[^>]*selected/);
    expect(sex).not.toMatch(/<option[^>]*selected[^>]*value="M"/);
    expect(country).toContain("Select country");
    expect(country).toContain("Brazil");
    expect(selectedValue(page, "country")).toBe("");
    expect(country).not.toMatch(/<option[^>]*value="BR"[^>]*selected/);
    expect(page).not.toMatch(/<input[^>]*name="country"/);
    expect(page).not.toContain('name="guardianEmail"');
    expect(page).toContain("I agree to the Terms of Use and Privacy Policy.");
    expect(page).not.toContain(copy("en").tickAgain);
    expect(page).not.toContain(copy("en").genderRequired);
    expect(block(page, "password")).not.toContain("value=");
    expect(page.match(/type="checkbox"/g)).toHaveLength(2);
  });

  it("keeps name, email, birth date, gender and country after a duplicate email, and leaves the password empty", () => {
    const state: FormState = { error: EMAIL_TAKEN, values: { ...kept, guardianEmail: "" } };
    const page = form({ minAge: 13, initialState: state });
    expect(block(page, "displayName")).toContain('value="Reef Costa"');
    expect(block(page, "email")).toContain('value="reef@example.com"');
    expect(block(page, "birthDate")).toContain(`value="${adult}"`);
    expect(selectedValue(page, "sex")).toBe("W");
    expect(selectedValue(page, "country")).toBe("PT");
    expect(selectInner(page, "country")).toContain("Portugal");
    expect(block(page, "password")).not.toContain("value=");
    expect(page).not.toContain('name="guardianEmail"');
    const emailAt = page.indexOf('name="email"');
    const messageAt = page.indexOf(copy("en").emailTaken);
    const passwordAt = page.indexOf('name="password"');
    expect(copy("en").emailTaken).toBe(EMAIL_TAKEN);
    expect(page.indexOf(copy("en").emailTaken, messageAt + 1)).toBe(-1);
    expect(emailAt).toBeLessThan(messageAt);
    expect(messageAt).toBeLessThan(passwordAt);
    expect(page).toContain(copy("en").tickAgain);
    const tickAt = page.indexOf(copy("en").tickAgain);
    const rulesAt = page.indexOf('name="rules"');
    const termsAt = page.indexOf('name="terms"');
    expect(tickAt).toBeLessThan(rulesAt);
    expect(rulesAt).toBeLessThan(termsAt);
    expect(page).not.toMatch(/type="checkbox"[^>]*checked/);
    expect(page.match(/type="checkbox"/g)).toHaveLength(2);
    expect(page).toContain("I agree to the competition rules.");
    expect(page).toContain("I agree to the Terms of Use and Privacy Policy.");
  });

  it("shows the Portuguese duplicate-email message beside the email field", () => {
    const state: FormState = { error: EMAIL_TAKEN, values: { ...kept, sex: "M", country: "BR", guardianEmail: "" } };
    const page = form({ minAge: 13, locale: "pt", initialState: state });
    const message = copy("pt").emailTaken;
    expect(message).toBe("Já existe uma conta com esse e-mail.");
    expect(page).toContain(message);
    expect(page).not.toContain(EMAIL_TAKEN);
    const emailAt = page.indexOf('name="email"');
    const messageAt = page.indexOf(message);
    const passwordAt = page.indexOf('name="password"');
    expect(emailAt).toBeLessThan(messageAt);
    expect(messageAt).toBeLessThan(passwordAt);
    expect(selectedValue(page, "sex")).toBe("M");
    expect(selectInner(page, "sex")).toContain("Masculino");
    expect(selectInner(page, "sex")).toContain("Selecione o gênero");
    expect(selectedValue(page, "country")).toBe("BR");
    expect(selectInner(page, "country")).toContain("Selecione o país");
    expect(page).toContain(copy("pt").tickAgain);
    expect(page).not.toContain(copy("en").tickAgain);
    expect(page).not.toMatch(/type="checkbox"[^>]*checked/);
  });

  it("still uses the birth date for the guardian step, and keeps gender and country visible", () => {
    const minorState: FormState = {
      error: EMAIL_TAKEN,
      values: { ...kept, birthDate: minor, sex: "M", country: "BR" },
    };
    const minorPage = form({ minAge: 13, initialState: minorState });
    expect(block(minorPage, "guardianEmail")).toContain('value="parent@example.com"');
    expect(minorPage).toContain("I acknowledge that a parent or guardian accepts the Terms of Use and the Privacy Policy for this account.");
    expect(selectInner(minorPage, "sex")).toContain("Men");
    expect(selectInner(minorPage, "country")).toContain("Brazil");
    expect(block(minorPage, "birthDate")).toContain(`value="${minor}"`);

    const childState: FormState = {
      error: null,
      values: { ...kept, birthDate: child, sex: "M", country: "AU", guardianEmail: "" },
    };
    const childPage = form({ minAge: 13, initialState: childState });
    expect(childPage).toContain(underageMessage(13));
    expect(childPage).toContain("disabled");
    expect(childPage).not.toContain('name="guardianEmail"');
    expect(selectInner(childPage, "sex")).toContain("Men");
    expect(selectedValue(childPage, "sex")).toBe("M");
    expect(selectedValue(childPage, "country")).toBe("AU");
    expect(childPage).not.toContain(copy("en").tickAgain);

    const childPt = form({ minAge: 13, locale: "pt", initialState: childState });
    expect(childPt).toContain("Você precisa ter 13 anos ou mais para criar uma conta.");
    expect(childPt).not.toContain(underageMessage(13));
  });

  it("asks for a gender under the field and keeps the other answers", () => {
    const state: FormState = {
      error: GENDER_REQUIRED,
      values: { ...kept, sex: "", country: "PT", guardianEmail: "" },
    };
    const page = form({ minAge: 13, initialState: state });
    expect(selectedValue(page, "sex")).toBe("");
    expect(selectedValue(page, "country")).toBe("PT");
    expect(selectInner(page, "country")).toContain("Portugal");
    expect(page).toContain(copy("en").genderRequired);
    const sexAt = page.indexOf('name="sex"');
    const messageAt = page.indexOf(copy("en").genderRequired);
    const countryAt = page.indexOf('name="country"');
    expect(sexAt).toBeLessThan(messageAt);
    expect(messageAt).toBeLessThan(countryAt);
    expect(page.indexOf(copy("en").genderRequired, messageAt + 1)).toBe(-1);
    expect(block(page, "displayName")).toContain('value="Reef Costa"');
    expect(block(page, "email")).toContain('value="reef@example.com"');
    expect(block(page, "birthDate")).toContain(`value="${adult}"`);
    expect(block(page, "password")).not.toContain("value=");
    expect(page).toContain(copy("en").tickAgain);
    expect(page).not.toMatch(/type="checkbox"[^>]*checked/);
  });

  it("asks for a country under the field and keeps a gender already chosen", () => {
    const state: FormState = {
      error: COUNTRY_REQUIRED,
      values: { ...kept, sex: "W", country: "", guardianEmail: "" },
    };
    const page = form({ minAge: 13, initialState: state });
    expect(selectedValue(page, "sex")).toBe("W");
    expect(selectedValue(page, "country")).toBe("");
    expect(selectInner(page, "country")).toContain("Select country");
    expect(selectInner(page, "country")).not.toMatch(/<option[^>]*value="BR"[^>]*selected/);
    expect(page).toContain(copy("en").countryRequired);
    expect(page).not.toContain("Enter a two-letter country code.");
    const countryAt = page.indexOf('name="country"');
    const messageAt = page.indexOf(copy("en").countryRequired);
    const rulesAt = page.indexOf('name="rules"');
    expect(countryAt).toBeLessThan(messageAt);
    expect(messageAt).toBeLessThan(rulesAt);
    expect(block(page, "displayName")).toContain('value="Reef Costa"');
    expect(block(page, "password")).not.toContain("value=");
    expect(page).toContain("I agree to the competition rules.");
    expect(page).toContain("I agree to the Terms of Use and Privacy Policy.");
  });

  it("shows the Portuguese gender and country refusals under the fields", () => {
    const gender = form({
      minAge: 13,
      locale: "pt",
      initialState: { error: GENDER_REQUIRED, values: { ...kept, sex: "", country: "BR", guardianEmail: "" } },
    });
    expect(gender).toContain(copy("pt").genderRequired);
    expect(gender).not.toContain(GENDER_REQUIRED);
    expect(gender).toContain("Selecione o gênero");
    expect(selectedValue(gender, "country")).toBe("BR");
    expect(gender).toContain(copy("pt").tickAgain);
    expect(gender).not.toContain(copy("en").tickAgain);

    const country = form({
      minAge: 13,
      locale: "pt",
      initialState: { error: COUNTRY_REQUIRED, values: { ...kept, sex: "M", country: "", guardianEmail: "" } },
    });
    expect(country).toContain("Selecione o país");
    expect(country).toContain(copy("pt").countryRequired);
    expect(country).not.toContain(COUNTRY_REQUIRED);
    expect(country).not.toContain("Select a country.");
    expect(selectedValue(country, "sex")).toBe("M");
    expect(selectInner(country, "sex")).toContain("Masculino");
  });

  it("shows other signup refusals in Portuguese and keeps the choices", () => {
    const samples = [CHECK_FIELDS, RULES_REQUIRED, TERMS_REQUIRED, GUARDIAN_UNDER_18, WALLET_MISMATCH, SIGN_IN_FAILED];
    for (const error of samples) {
      const page = form({
        minAge: 13,
        locale: "pt",
        initialState: { error, values: { ...kept, sex: "W", country: "PT", guardianEmail: "" } },
      });
      const shown = signupShownError(error, "pt");
      expect(shown).toBeTruthy();
      expect(page).toContain(shown!);
      expect(page).not.toContain(error);
      expect(selectedValue(page, "sex")).toBe("W");
      expect(selectedValue(page, "country")).toBe("PT");
      expect(page).not.toMatch(/type="checkbox"[^>]*checked/);
    }
  });
});
