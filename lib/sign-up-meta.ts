import type { Metadata } from "next";
import { languageAlternates } from "@/lib/alternates";
import { readMinimumAge, type MinimumAge } from "@/lib/min-age";

const PT_SHARED = "Crie uma conta de atleta. A inscrição é gratuita.";
const PT_AGE_18 = "É preciso ter 18 anos ou mais.";
const PT_AGE_13 =
  "Você precisa ter 13 anos ou mais. De 13 a 17, é preciso o e-mail de um responsável antes que a conta possa inscrever uma onda.";

const EN_SHARED = "Create an athlete account. Entry is free.";
const EN_AGE_18 = "You must be 18 or older.";
const EN_AGE_13 = "You must be 13 or older. Ages 13 to 17 need a guardian's email before the account can enter.";

/** Portuguese sign-up description. The age sentence follows the floor. */
export function portugueseSignUpDescription(minAge: MinimumAge = readMinimumAge()): string {
  return `${PT_SHARED} ${minAge === 13 ? PT_AGE_13 : PT_AGE_18}`;
}

/** English sign-up description. The age sentence follows the floor. */
export function englishSignUpDescription(minAge: MinimumAge = readMinimumAge()): string {
  return `${EN_SHARED} ${minAge === 13 ? EN_AGE_13 : EN_AGE_18}`;
}

/** description, og:description, and twitter:description all use the same floor sentence. */
export function signUpMetadata(locale: "en" | "pt"): Metadata {
  const description = locale === "pt" ? portugueseSignUpDescription() : englishSignUpDescription();
  return {
    title: locale === "pt" ? "Criar conta" : "Sign up",
    description,
    openGraph: { description },
    twitter: { description },
    ...(locale === "pt" ? { alternates: languageAlternates("/sign-up") } : {}),
  };
}
