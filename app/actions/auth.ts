"use server";

import { isGenericAuthPath, postAuthPath } from "@/lib/login-destination";
import { readPostAuthJudgeState } from "@/lib/judge-queue";
import { signupFieldValues, type SignupFieldValues } from "@/lib/signup-form";

export type FormState = { error: string | null; values?: SignupFieldValues };

const NO_PASSWORD = "Sign in with Google, Apple, or a passkey. There is no platform password.";

/**
 * After a successful sign-in: Home when there is no callback. Practice opens
 * only when a non-admin judge signs in with the /judge callback and has not
 * finished the one practice wave. ADMIN accounts stay on /judge. The check is
 * read-only: it never draws and never writes a ballot.
 */
export async function signedInDestination(
  user: { id: string; accountStatus: string; role?: string } | null,
  requested: string,
): Promise<string> {
  if (!user) return requested.trim() ? requested : "/";
  if (!requested.trim()) return "/";
  if (!isGenericAuthPath(requested)) return requested;
  const state = await readPostAuthJudgeState(user.id);
  return postAuthPath({
    accountStatus: user.accountStatus,
    requested,
    hasEligibleWave: state.hasEligibleWave,
    firstVisit: !state.onboarded,
    role: user.role,
  });
}

/** Password sign-in is gone. Access is Google, Apple, or a passkey. */
export async function login(_prev: FormState, _formData: FormData): Promise<FormState> {
  return { error: NO_PASSWORD };
}

/** Password sign-up is gone. A new account opens with Google, Apple, or a passkey. */
export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  return { error: NO_PASSWORD, values: signupFieldValues(formData) };
}
