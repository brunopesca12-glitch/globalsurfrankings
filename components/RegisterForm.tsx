"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { register, type FormState } from "@/app/actions/auth";
import { lightButton, lightField } from "@/components/light-ui";
import { ageBand, saoPauloToday, signupCollectsGuardian } from "@/lib/age";
import { agreementPieces } from "@/lib/agreement-label";
import type { CountryOption } from "@/lib/countries";
import { copy } from "@/lib/i18n";
import { underageMessage, type MinimumAge } from "@/lib/min-age";
import type { Locale } from "@/lib/locale-path";
import { TIES_NOTICE_EN, TIES_NOTICE_PT } from "@/lib/desktop-ux";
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
const agreeBox = "h-6 w-6 shrink-0 accent-[#3f6b00]";
const EMPTY: FormState = { error: null };

function AgreementBox({
  id,
  name,
  sentence,
  locale,
}: {
  id: string;
  name: string;
  sentence: string;
  locale: Locale;
}) {
  const pieces = agreementPieces(sentence, locale);
  return (
    <div className="flex min-h-14 items-start gap-1 py-1 text-sm">
      <label htmlFor={id} className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center">
        <input id={id} className={agreeBox} type="checkbox" name={name} required />
      </label>
      <span className="min-w-0 flex-1 py-2 leading-6">
        {pieces.map((piece, index) =>
          piece.kind === "link" ? (
            <Link
              key={`${piece.href}-${index}`}
              href={piece.href}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-[44px] items-center py-2 text-[#3f6b00]"
              onClick={(event) => event.stopPropagation()}
            >
              {piece.text}
            </Link>
          ) : (
            <label key={index} htmlFor={id} className="inline-flex min-h-[44px] cursor-pointer items-center py-2">
              {piece.text}
            </label>
          ),
        )}
      </span>
    </div>
  );
}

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
  door = false,
}: {
  minAge: MinimumAge;
  locale?: Locale;
  countries: CountryOption[];
  initialState?: FormState;
  /** The single /judge door. A new account continues into the one practice wave. */
  door?: boolean;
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
      <AgreementBox id="signup-rules" name="rules" sentence={t.rulesBox} locale={locale} />
      <AgreementBox id="signup-terms" name="terms" sentence={minor ? t.termsMinor : t.termsAdult} locale={locale} />
      <div className="border border-[#d9dde0] bg-[#f7f8f4] px-3 py-3 text-sm leading-relaxed" data-testid="signup-ties">
        <p>{locale === "pt" ? TIES_NOTICE_PT : TIES_NOTICE_EN}</p>
        <label className="mt-3 flex items-start gap-2">
          <input className={agreeBox} type="checkbox" name="ties" required />
          <span>{locale === "pt" ? "Li o aviso de vínculos." : "I have read the ties notice."}</span>
        </label>
      </div>
      {door ? <input type="hidden" name="entry" value="judge" /> : null}
      <button className={button} type="submit" disabled={pending || locked || blocked}>
        {pending || locked ? t.creating : t.create}
      </button>
    </form>
  );
}
