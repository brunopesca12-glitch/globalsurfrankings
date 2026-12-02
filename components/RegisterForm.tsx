"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { register, type FormState } from "@/app/actions/auth";
import { lightButton, lightCheck, lightCheckBox, lightCheckLink, lightField } from "@/components/light-ui";
import { ageBand, saoPauloToday, signupCollectsGuardian } from "@/lib/age";
import type { CountryOption } from "@/lib/countries";
import { copy } from "@/lib/i18n";
import { underageMessage, type MinimumAge } from "@/lib/min-age";
import type { Locale } from "@/lib/locale-path";
import {
  COUNTRY_REQUIRED,
  EMAIL_TAKEN,
  GENDER_REQUIRED,
  isSignupCountry,
  signupShownError,
  type SignupFieldValues,
} from "@/lib/signup-form";

const field = lightField;
const button = lightButton;
const hint = "mt-1 block text-xs text-[#59636a]";
const EMPTY: FormState = { error: null };

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">{message}</p>;
}

function useSubmitLock(state: { error: string | null }) {
  const lock = useRef(false);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    lock.current = false;
    setLocked(false);
  }, [state]);
  function guard(formData: FormData, submit: (formData: FormData) => void) {
    if (lock.current) return;
    lock.current = true;
    setLocked(true);
    submit(formData);
  }
  return { locked, guard };
}

function keptSex(values: SignupFieldValues | undefined): "M" | "W" | "" {
  return values?.sex === "M" || values?.sex === "W" ? values.sex : "";
}

function keptCountry(values: SignupFieldValues | undefined): string {
  return values && isSignupCountry(values.country) ? values.country : "";
}

export function RegisterForm({
  minAge,
  locale = "en",
  countries,
  initialState = EMPTY,
}: {
  minAge: MinimumAge;
  locale?: Locale;
  countries: CountryOption[];
  initialState?: FormState;
}) {
  const [state, action, pending] = useActionState(register, initialState);
  const { locked, guard } = useSubmitLock(state);
  const [seen, setSeen] = useState(state);
  const [displayName, setDisplayName] = useState(initialState.values?.displayName ?? "");
  const [email, setEmail] = useState(initialState.values?.email ?? "");
  const [birth, setBirth] = useState(initialState.values?.birthDate ?? "");
  const [sex, setSex] = useState<"M" | "W" | "">(keptSex(initialState.values));
  const [country, setCountry] = useState(keptCountry(initialState.values));
  const [guardianEmail, setGuardianEmail] = useState(initialState.values?.guardianEmail ?? "");
  if (state !== seen) {
    setSeen(state);
    if (state.values) {
      setDisplayName(state.values.displayName);
      setEmail(state.values.email);
      setBirth(state.values.birthDate);
      setSex(keptSex(state.values));
      setCountry(keptCountry(state.values));
      setGuardianEmail(state.values.guardianEmail);
    }
  }
  const today = saoPauloToday();
  const band = birth ? ageBand(birth, today) : null;
  const blocked = band != null && minAge !== 0 && (minAge === 18 ? band !== "18+" : band === "under-13");
  const minor = signupCollectsGuardian(band, minAge);
  const t = copy(locale);
  const href = (path: string) => (locale === "pt" ? `/pt${path}` : path);
  const emailTaken = state.error === EMAIL_TAKEN;
  const genderMissing = state.error === GENDER_REQUIRED;
  const countryMissing = state.error === COUNTRY_REQUIRED;
  const askToTickAgain = state.error != null && state.values != null;
  const countryValue = isSignupCountry(country) ? country : "";
  return (
    <form action={(formData) => guard(formData, action)} className="space-y-4">
      <ErrorNote
        message={emailTaken || genderMissing || countryMissing ? null : signupShownError(state.error, locale)}
      />
      <label className="block text-sm">
        {t.nickname}
        <input
          className={field}
          name="displayName"
          required
          minLength={2}
          maxLength={80}
          autoComplete="nickname"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <span className={hint}>{t.nicknameHelp}</span>
      </label>
      <label className="block text-sm">
        {t.email}
        <input
          className={field}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          aria-invalid={emailTaken || undefined}
          aria-describedby={emailTaken ? "signup-email-error" : undefined}
          onChange={(event) => setEmail(event.target.value)}
        />
        {emailTaken ? (
          <span id="signup-email-error" className="mt-1 block border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">
            {t.emailTaken}
          </span>
        ) : null}
      </label>
      <label className="block text-sm">
        {t.password}
        <input className={field} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="block text-sm">
        {t.birth}
        <input
          className={field}
          name="birthDate"
          type="date"
          required
          value={birth}
          onChange={(event) => setBirth(event.target.value)}
        />
        <span className={hint}>{band ? t.birthLocked : t.birthHelp}</span>
      </label>
      {blocked ? (
        <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">{signupShownError(underageMessage(minAge), locale)}</p>
      ) : null}
      {minor ? (
        <label className="block text-sm">
          {t.guardianEmail}
          <input
            className={field}
            name="guardianEmail"
            type="email"
            autoComplete="off"
            required
            value={guardianEmail}
            onChange={(event) => setGuardianEmail(event.target.value)}
          />
          <span className={hint}>{t.guardianHelp}</span>
        </label>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          {t.gender}
          <select
            className={field}
            name="sex"
            value={sex}
            aria-invalid={genderMissing || undefined}
            aria-describedby={genderMissing ? "signup-sex-error" : undefined}
            onChange={(event) => {
              const next = event.target.value;
              setSex(next === "M" || next === "W" ? next : "");
            }}
          >
            <option value="">{t.genderPlaceholder}</option>
            <option value="M">{t.men}</option>
            <option value="W">{t.women}</option>
          </select>
          {genderMissing ? (
            <span id="signup-sex-error" className="mt-1 block border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">
              {t.genderRequired}
            </span>
          ) : null}
        </label>
        <label className="block text-sm">
          {t.country}
          <select
            className={field}
            name="country"
            value={countryValue}
            aria-invalid={countryMissing || undefined}
            aria-describedby={countryMissing ? "signup-country-error" : undefined}
            onChange={(event) => setCountry(event.target.value)}
          >
            <option value="">{t.countryPlaceholder}</option>
            {countries.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
          {countryMissing ? (
            <span id="signup-country-error" className="mt-1 block border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">
              {t.countryRequired}
            </span>
          ) : null}
        </label>
      </div>
      {askToTickAgain ? <p className="border border-stamp/40 bg-white px-3 py-2 text-sm text-stamp">{t.tickAgain}</p> : null}
      <label className={lightCheck}>
        <input className={lightCheckBox} type="checkbox" name="rules" required />
        <span className="flex min-w-0 flex-1">
          <Link href={href("/rules")} className={lightCheckLink}>
            {t.rulesBox}
          </Link>
        </span>
      </label>
      <label className={lightCheck}>
        <input className={lightCheckBox} type="checkbox" name="terms" required />
        <span className="flex min-w-0 flex-1">
          {minor ? (
            <>
              <Link href={href("/terms")} className={lightCheckLink}>
                {t.termsMinor}
              </Link>
            </>
          ) : (
            <>
              <Link href={href("/terms")} className={lightCheckLink}>
                {t.termsAdult}
              </Link>
            </>
          )}
        </span>
      </label>
      <button className={button} type="submit" disabled={pending || locked || blocked}>
        {pending || locked ? t.creating : t.create}
      </button>
    </form>
  );
}
