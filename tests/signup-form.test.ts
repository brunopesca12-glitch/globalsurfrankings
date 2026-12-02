import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RegisterForm } from "@/components/RegisterForm";
import { birthIsoForAge, saoPauloToday } from "@/lib/age";
import { COUNTRY_CODES, countryOptions } from "@/lib/countries";
import { copy } from "@/lib/i18n";
import { underageMessage } from "@/lib/min-age";
import { EMAIL_TAKEN, signupFieldValues, type SignupFieldValues } from "@/lib/signup-form";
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

  it("leaves sex empty when the form did not send one, so Men can stay the preselected division", () => {
    expect(signupFieldValues(new FormData()).sex).toBe("");
  });

  it("returns those fields from every register refusal and never a password", () => {
    const source = readFileSync("app/actions/auth.ts", "utf8");
    const body = source.slice(source.indexOf("export async function register"));
    expect(body).toContain("values: signupFieldValues(formData)");
    expect(body).not.toMatch(/return \{ error:/);
    expect(body).not.toMatch(/values:[^;\n]*password/);
    expect(source).toContain("return keep(formData, EMAIL_TAKEN)");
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
  });
});

describe("sign-up form", () => {
  it("shows gender and country before a birth date is typed, with Men and Brazil preselected", () => {
    const page = form({ minAge: 13 });
    const sex = selectInner(page, "sex");
    const country = selectInner(page, "country");
    expect(sex).toContain("Men");
    expect(sex).toContain("Women");
    expect(selectedValue(page, "sex")).toBe("M");
    expect(country).toContain("Brazil");
    expect(selectedValue(page, "country")).toBe("BR");
    expect(page).not.toMatch(/<input[^>]*name="country"/);
    expect(page).not.toContain('name="guardianEmail"');
    expect(page).toContain("I agree to the Terms of Use and Privacy Policy.");
    expect(block(page, "password")).not.toContain("value=");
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
    expect(selectedValue(page, "country")).toBe("BR");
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
    expect(selectedValue(childPage, "country")).toBe("AU");
  });
});
