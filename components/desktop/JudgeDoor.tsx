"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { login, type FormState } from "@/app/actions/auth";
import { lookupEmail, type EmailStep } from "@/app/actions/desktop";
import { RegisterForm } from "@/components/RegisterForm";
import type { CountryOption } from "@/lib/countries";
import type { MinimumAge } from "@/lib/min-age";
import type { Locale } from "@/lib/locale-path";

const EMPTY_EMAIL: EmailStep = { step: "invalid", email: "" };
const EMPTY_LOGIN: FormState = { error: null };

export function JudgeDoor({
  locale,
  minAge,
  countries,
  intent,
}: {
  locale: Locale;
  minAge: MinimumAge;
  countries: CountryOption[];
  intent: boolean;
}) {
  const [emailState, emailAction, emailPending] = useActionState(lookupEmail, EMPTY_EMAIL);
  const [loginState, loginAction, loginPending] = useActionState(login, EMPTY_LOGIN);
  const [step, setStep] = useState<"email" | "password" | "signup">("email");
  const hold = useRef(false);
  useEffect(() => {
    if (hold.current) return;
    if (emailState.step === "password" || emailState.step === "signup") setStep(emailState.step);
  }, [emailState]);
  const callback = `${locale === "pt" ? "/pt/judge" : "/judge"}${intent ? "?intent=submit" : ""}`;
  const pt = locale === "pt";

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12" data-testid="judge-door">
      <p className="text-xs uppercase tracking-[0.2em] text-[#59636a]">{pt ? "JULGAR NA GSR" : "JUDGE ON GSR"}</p>
      <h1 className="mt-2 font-serif text-4xl">{pt ? "Informe seu e-mail para continuar" : "Enter your email to continue"}</h1>
      {step === "email" ? (
        <form action={emailAction} className="mt-6 space-y-3">
          <p className="text-sm text-[#59636a]">{pt ? "Já tem conta? Vamos pedir a sua senha." : "Already have one? We'll ask for your password."}</p>
          <p className="text-sm text-[#59636a]">{pt ? "Novo por aqui? Vamos criar sua conta grátis no próximo passo." : "New here? We'll create your free account in the next step."}</p>
          <label className="block text-sm">
            {pt ? "E-mail" : "Email"}
            <input name="email" type="email" required autoComplete="email" className="mt-1 w-full border border-[#d9dde0] px-3 py-3" />
          </label>
          {emailState.step === "invalid" && emailState.email ? (
            <p className="text-sm text-red-700">{pt ? "Esse e-mail não serve." : "That email does not work."}</p>
          ) : null}
          <button
            type="submit"
            className="min-h-12 w-full bg-[#c8ff3d] font-bold"
            disabled={emailPending}
            onClick={() => {
              hold.current = false;
            }}
          >
            {pt ? "Continuar" : "Continue"}
          </button>
        </form>
      ) : null}
      {step === "password" ? (
        <form action={loginAction} className="mt-6 space-y-3">
          <p className="text-sm">{pt ? "Já tem conta? Vamos pedir a sua senha." : "Already have one? We'll ask for your password."}</p>
          <input type="hidden" name="email" value={emailState.email} />
          <input type="hidden" name="callbackUrl" value={callback} />
          <label className="block text-sm">
            {pt ? "Senha" : "Password"}
            <input name="password" type="password" required minLength={8} autoComplete="current-password" className="mt-1 w-full border border-[#d9dde0] px-3 py-3" />
          </label>
          {loginState.error ? <p className="text-sm text-red-700">{loginState.error}</p> : null}
          <button type="submit" className="min-h-12 w-full bg-[#c8ff3d] font-bold" disabled={loginPending}>
            {pt ? "Continuar" : "Continue"}
          </button>
          <button
            type="button"
            className="text-sm underline"
            onClick={() => {
              hold.current = true;
              setStep("email");
            }}
          >
            {pt ? "Usar outro e-mail" : "Use a different email"}
          </button>
        </form>
      ) : null}
      {step === "signup" ? (
        <div className="mt-6">
          <p className="mb-4 text-sm">{pt ? "Novo por aqui? Vamos criar sua conta grátis no próximo passo." : "New here? We'll create your free account in the next step."}</p>
          <RegisterForm
            minAge={minAge}
            locale={locale}
            countries={countries}
            door
            initialState={{ error: null, values: { displayName: "", email: emailState.email, birthDate: "", sex: "", country: "", guardianEmail: "" } }}
          />
        </div>
      ) : null}
    </div>
  );
}
