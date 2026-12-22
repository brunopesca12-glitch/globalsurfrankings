"use client";

import { useActionState, useState } from "react";
import { completeFirstAccess, type FirstAccessState } from "@/app/actions/first-access";
import { lightButton, lightField } from "@/components/light-ui";
import { ageBand, saoPauloToday, signupCollectsGuardian } from "@/lib/age";
import type { CountryOption } from "@/lib/countries";

const EMPTY: FirstAccessState = { error: null };

export function FirstAccessForm({
  locale,
  countries,
  email,
}: {
  locale: "en" | "pt";
  countries: CountryOption[];
  email: string;
}) {
  const [state, action, pending] = useActionState(completeFirstAccess, EMPTY);
  const [birth, setBirth] = useState("");
  const band = birth ? ageBand(birth, saoPauloToday()) : null;
  const askGuardian = signupCollectsGuardian(band);
  const pt = locale === "pt";
  return (
    <form action={action} className="mt-6 space-y-4" data-testid="first-access-form">
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      <p className="text-sm text-[#59636a]">{email}</p>
      <label className="block text-sm">
        {pt ? "Apelido" : "Nickname"}
        <input className={lightField} name="displayName" required minLength={2} maxLength={80} />
      </label>
      <label className="block text-sm">
        {pt ? "Data de nascimento" : "Date of birth"}
        <input className={lightField} name="birthDate" type="date" required value={birth} onChange={(event) => setBirth(event.target.value)} />
      </label>
      <label className="block text-sm">
        {pt ? "Seu pico" : "Your spot"}
        <input className={lightField} name="homeBreak" required minLength={2} maxLength={80} />
      </label>
      {askGuardian ? (
        <label className="block text-sm">
          {pt ? "E-mail do responsável (opcional)" : "Guardian email (optional)"}
          <input className={lightField} name="guardianEmail" type="email" />
        </label>
      ) : null}
      <label className="block text-sm">
        {pt ? "Divisão" : "Gender division"}
        <select className={lightField} name="sex" required defaultValue="">
          <option value="">{pt ? "Escolha" : "Choose"}</option>
          <option value="M">{pt ? "Masculino" : "Men"}</option>
          <option value="W">{pt ? "Feminino" : "Women"}</option>
        </select>
      </label>
      <label className="block text-sm">
        {pt ? "País" : "Country"}
        <select className={lightField} name="country" required defaultValue="">
          <option value="">{pt ? "Escolha" : "Choose"}</option>
          {countries.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="terms" required />
        <span>{pt ? "Aceito os Termos e as Regras." : "I accept the Terms and Rules."}</span>
      </label>
      <button className={lightButton} type="submit" disabled={pending}>
        {pending ? (pt ? "Salvando" : "Saving") : pt ? "Continuar" : "Continue"}
      </button>
    </form>
  );
}
