"use server";

import { Prisma } from "@prisma/client";
import { compare, hash } from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isUserCurrentlyBanned } from "@/lib/ban";
import { safeCallback } from "@/lib/auth-redirect";
import { cookies } from "next/headers";
import { BIRTH_DATE_MESSAGE, decideSignup, saoPauloToday, ageBand } from "@/lib/age";
import { readMinimumAge, underageLock, underageMessage } from "@/lib/min-age";
import { minorNickname, NICKNAME_MESSAGE } from "@/lib/nickname";
import { parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { signIn } from "@/lib/auth";
import { sendGuardianConsentEmail } from "@/app/actions/guardian";
import { TERMS_REQUIRED, adultTermsAcceptance, minorAcknowledgement, termsBoxChecked } from "@/lib/legal";
import { rememberAuthLocale } from "@/lib/locale";
import { isGenericAuthPath, landingPath, postAuthPath, SIGNUP_WELCOME_PATH } from "@/lib/login-destination";
import { readPostAuthJudgeState } from "@/lib/judge-queue";

import { allocateHandle } from "@/lib/slug";
import {
  CHECK_FIELDS,
  COUNTRY_REQUIRED,
  EMAIL_TAKEN,
  GENDER_REQUIRED,
  GUARDIAN_UNDER_18,
  isSignupCountry,
  RULES_REQUIRED,
  TIES_REQUIRED,
  SIGN_IN_FAILED,
  signupFieldValues,
  WALLET_MISMATCH,
  type SignupFieldValues,
} from "@/lib/signup-form";
import { parseWallet, walletFieldEnabled } from "@/lib/wallet";

export type FormState = { error: string | null; values?: SignupFieldValues };

function keep(formData: FormData, error: string): FormState {
  return { error, values: signupFieldValues(formData) };
}

const credentials = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72),
});

/**
 * After a successful sign-in: Home when there is no callback. Practice opens
 * only when a non-admin judge signs in with the /judge callback and has not
 * finished the one practice wave. ADMIN accounts stay on /judge. The check is
 * read-only: it never draws and never writes a ballot.
 */
async function signedInDestination(
  user: { id: string; accountStatus: string; role?: string } | null,
  requested: string,
): Promise<string> {
  if (!user) return requested.trim() ? requested : "/";
  if (user.accountStatus === "PENDING_GUARDIAN") return "/guardian";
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

async function authenticateAccount(
  email: string,
  password: string,
  failure = "Invalid email or password.",
): Promise<FormState | null> {
  try {
    const destination = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo: "/",
    });
    if (typeof destination !== "string" || /[?&]error=/.test(destination)) {
      return { error: failure };
    }
  } catch (error) {
    if (error instanceof AuthError) return { error: failure };
    throw error;
  }
  return null;
}

async function finishSignIn(redirectTo: string): Promise<never> {
  const locale = await rememberAuthLocale();
  redirect(landingPath(redirectTo, locale));
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Invalid email or password." };

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, bannedAt: true, bannedUntil: true, passwordHash: true, accountStatus: true, role: true },
  });
  if (existing && isUserCurrentlyBanned(existing)) {
    const matches = await compare(parsed.data.password, existing.passwordHash);
    if (matches) return { error: "This account is closed." };
  }

  const requested =
    existing?.accountStatus === "PENDING_GUARDIAN"
      ? "/guardian"
      : safeCallback(String(formData.get("callbackUrl") ?? ""), "/");

  // Destination and the eligibility read run only after the password checks out.
  const failed = await authenticateAccount(email, parsed.data.password);
  if (failed) return failed;
  return finishSignIn(await signedInDestination(existing, requested));
}

const signup = z.object({
  displayName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72),
  sex: z.enum(["M", "W"]).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  country: z.string().trim().max(2).optional(),
  city: z.string().trim().max(80).optional(),
  pro: z.boolean(),
  walletNetwork: z.string().optional(),
  walletAddress: z.string().optional(),
});

async function uniqueSlug(name: string): Promise<string> {
  return allocateHandle(name, async (handle) => Boolean(await prisma.athlete.findUnique({ where: { slug: handle } })));
}

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signup.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    sex: formData.get("sex") || undefined,
    birthDate: formData.get("birthDate"),
    country: String(formData.get("country") ?? ""),
    city: String(formData.get("city") ?? ""),
    pro: formData.get("pro") === "on",
    walletNetwork: String(formData.get("walletNetwork") ?? ""),
    walletAddress: String(formData.get("walletAddress") ?? ""),
  });
  if (!parsed.success) return keep(formData, CHECK_FIELDS);

  const jar = await cookies();
  const minAge = readMinimumAge();
  if (jar.get("gsr-underage")?.value === "1") return keep(formData, underageLock(minAge));
  const birthDate = parseDateOnly(parsed.data.birthDate);
  const today = saoPauloToday();
  const decision = decideSignup({
    birthIso: parsed.data.birthDate,
    todayIso: today,
    email: parsed.data.email,
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
    minAge,
  });
  if (!decision.ok) {
    if (decision.error === underageMessage(minAge)) {
      jar.set("gsr-underage", "1", { httpOnly: true, sameSite: "lax", maxAge: 60 * 60, path: "/" });
    }
    return keep(formData, decision.error);
  }
  if (!birthDate) return keep(formData, BIRTH_DATE_MESSAGE);
  const nickname = decision.pending ? minorNickname(parsed.data.displayName) : parsed.data.displayName;
  if (!nickname) return keep(formData, NICKNAME_MESSAGE);
  if (decision.pending) {
    const guardianUser = await prisma.user.findUnique({
      where: { email: decision.guardianEmail },
      select: { birthDate: true },
    });
    const guardianBand = guardianUser?.birthDate ? ageBand(guardianUser.birthDate.toISOString().slice(0, 10), today) : null;
    if (guardianBand && guardianBand !== "18+") {
      return keep(formData, GUARDIAN_UNDER_18);
    }
  }
  const country = (parsed.data.country ?? "").toUpperCase();
  if (parsed.data.sex !== "M" && parsed.data.sex !== "W") return keep(formData, GENDER_REQUIRED);
  if (!isSignupCountry(country)) return keep(formData, COUNTRY_REQUIRED);

  const walletText = decision.pending || !walletFieldEnabled() ? "" : (parsed.data.walletAddress?.trim() ?? "");
  const wallet = walletText ? parseWallet(parsed.data.walletNetwork ?? "", walletText) : null;
  if (walletText && !wallet) {
    return keep(formData, WALLET_MISMATCH);
  }

  if (formData.get("rules") !== "on") {
    return keep(formData, RULES_REQUIRED);
  }
  if (!termsBoxChecked(formData.get("terms"))) return keep(formData, TERMS_REQUIRED);
  if (formData.get("ties") !== "on") return keep(formData, TIES_REQUIRED);
  const record = decision.pending ? minorAcknowledgement() : adultTermsAcceptance();

  const email = parsed.data.email.toLowerCase();
  const taken = await prisma.user.findUnique({ where: { email } });
  if (taken) {
    const samePassword = await compare(parsed.data.password, taken.passwordHash);
    if (!samePassword) return keep(formData, EMAIL_TAKEN);
    const failed = await authenticateAccount(email, parsed.data.password, SIGN_IN_FAILED);
    if (failed) return { ...failed, values: signupFieldValues(formData) };
    return finishSignIn(await signedInDestination(taken, String(formData.get("entry") ?? "") === "judge" ? "/judge" : "/"));
  }

  const passwordHash = await hash(parsed.data.password, 10);
  try {
    if (decision.pending) {
      // Terms: edition, country, and city are not kept until the guardian accepts.
      const user = await prisma.user.create({
        data: {
          email,
          name: nickname,
          passwordHash,
          role: "ATHLETE",
          accountStatus: "PENDING_GUARDIAN",
          birthDate,
          signedUpMinor: true,
          judgeNamePublic: false,
          ...record,
          guardian: { create: { email: decision.guardianEmail, signupBand: decision.band } },
        },
      });
      await sendGuardianConsentEmail({
        userId: user.id,
        nickname,
        guardianEmail: decision.guardianEmail,
        band: decision.band,
      });
    } else {
      const slug = await uniqueSlug(nickname);
      await prisma.user.create({
        data: {
          email,
          name: nickname,
          passwordHash,
          role: "ATHLETE",
          accountStatus: "ACTIVE",
          birthDate,
          signedUpMinor: false,
          ...record,
          athlete: {
            create: {
              displayName: nickname,
              slug,
              sex: parsed.data.sex!,
              birthDate,
              country,
              city: parsed.data.city || null,
              verification: parsed.data.pro ? "VERIFIED_PRO" : "VERIFIED",
              walletNetwork: wallet?.network ?? null,
              walletAddress: wallet?.address ?? null,
              hashtags: [],
              judgingDutyCurrent: true,
            },
          },
        },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.user.findUnique({ where: { email } });
      const samePassword = existing ? await compare(parsed.data.password, existing.passwordHash) : false;
      if (!existing || !samePassword) return keep(formData, EMAIL_TAKEN);
      const failed = await authenticateAccount(email, parsed.data.password, SIGN_IN_FAILED);
      if (failed) return { ...failed, values: signupFieldValues(formData) };
      return finishSignIn(await signedInDestination(existing, String(formData.get("entry") ?? "") === "judge" ? "/judge" : "/"));
    }
    throw error;
  }

  const failed = await authenticateAccount(email, parsed.data.password, SIGN_IN_FAILED);
  if (failed) return { ...failed, values: signupFieldValues(formData) };
  // The judge door sends a new surfer to the one practice wave. Other sign-up pages still open My Waves.
  const redirectTo = decision.pending
    ? "/guardian"
    : String(formData.get("entry") ?? "") === "judge"
      ? "/practice"
      : SIGNUP_WELCOME_PATH;
  return finishSignIn(redirectTo);
}
