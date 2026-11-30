import { readMinimumAge, type MinimumAge } from "@/lib/min-age";

const SHARED = "Crie uma conta de atleta. A inscrição é gratuita.";
const AGE_18 = "É preciso ter 18 anos ou mais.";
const AGE_13 =
  "Você precisa ter 13 anos ou mais. De 13 a 17, é preciso o e-mail de um responsável antes que a conta possa inscrever uma onda.";

/** Portuguese sign-up description. The age sentence follows the floor. */
export function portugueseSignUpDescription(minAge: MinimumAge = readMinimumAge()): string {
  return `${SHARED} ${minAge === 13 ? AGE_13 : AGE_18}`;
}
