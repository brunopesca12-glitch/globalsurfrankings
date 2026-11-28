"use server";

import { Prisma } from "@prisma/client";
import { compare, hash } from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeCallback } from "@/lib/auth-redirect";
import { BIRTH_DATE_MESSAGE, decideSignup } from "@/lib/age";
import { bigWaveEnrollment, isBigWaveModality } from "@/lib/big-wave";
import { parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { signIn } from "@/lib/auth";
import { sendGuardianConsentEmail } from "@/app/actions/guardian";
import { TERMS_REQUIRED, termsBoxChecked, termsStamp } from "@/lib/legal";
import { slugify } from "@/lib/slug";
import { parseWallet } from "@/lib/wallet";

export type FormState = { error: string | null };

const credentials = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72),
});

async function signInAccount(
  email: string,
  password: string,
  redirectTo: string,
  failure = "Invalid email or password.",
): Promise<FormState> {
  try {
    const destination = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo,
    });
    if (typeof destination !== "string" || /[?&]error=/.test(destination)) {
      return { error: failure };
    }
  } catch (error) {
    if (error instanceof AuthError) return { error: failure };
    throw error;
  }
  redirect(redirectTo);
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Invalid email or password." };

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { bannedAt: true, passwordHash: true } });
  if (existing?.bannedAt) {
    const matches = await compare(parsed.data.password, existing.passwordHash);
    if (matches) return { error: "This account is closed." };
  }

  const redirectTo = safeCallback(String(formData.get("callbackUrl") ?? ""), "/judge");
  return signInAccount(email, parsed.data.password, redirectTo);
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
  const base = slugify(name);
  const existing = await prisma.athlete.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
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
  if (!parsed.success) return { error: "Check the fields. The password needs 8 characters." };

  const birthDate = parseDateOnly(parsed.data.birthDate);
  const today = new Date().toISOString().slice(0, 10);
  const decision = decideSignup({
    birthIso: parsed.data.birthDate,
    todayIso: today,
    email: parsed.data.email,
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
  });
  if (!decision.ok) return { error: decision.error };
  if (!birthDate) return { error: BIRTH_DATE_MESSAGE };
  const enrollment = bigWaveEnrollment({
    birthIso: parsed.data.birthDate,
    onIso: today,
    requested: formData.get("bigWave") === "on" || isBigWaveModality(String(formData.get("modality") ?? "")),
  });
  if (!enrollment.ok) return { error: enrollment.error };
  const country = (parsed.data.country ?? "").toUpperCase();
  if (!decision.pending) {
    if (parsed.data.sex !== "M" && parsed.data.sex !== "W") return { error: "Choose an edition." };
    if (!/^[A-Z]{2}$/.test(country)) return { error: "Enter a two-letter country code." };
  }

  const walletText = decision.pending ? "" : (parsed.data.walletAddress?.trim() ?? "");
  const wallet = walletText ? parseWallet(parsed.data.walletNetwork ?? "", walletText) : null;
  if (walletText && !wallet) {
    return { error: "That wallet address does not match the network. Paste the public address only." };
  }

  if (formData.get("rules") !== "on") {
    return { error: "Tick the box to agree to the competition rules." };
  }
  if (!termsBoxChecked(formData.get("terms"))) return { error: TERMS_REQUIRED };
  const accepted = termsStamp();

  const email = parsed.data.email.toLowerCase();
  const taken = await prisma.user.findUnique({ where: { email } });
  if (taken) {
    const samePassword = await compare(parsed.data.password, taken.passwordHash);
    if (!samePassword) return { error: "An account with that email already exists." };
    return signInAccount(
      email,
      parsed.data.password,
      taken.accountStatus === "PENDING_GUARDIAN" ? "/guardian" : "/judge",
      "Account created, but sign-in failed. Try signing in.",
    );
  }

  const passwordHash = await hash(parsed.data.password, 10);
  const nickname = parsed.data.displayName;
  try {
    if (decision.pending) {
      const user = await prisma.user.create({
        data: {
          email,
          name: nickname,
          passwordHash,
          role: "ATHLETE",
          accountStatus: "PENDING_GUARDIAN",
          birthDate,
          bigWave: false,
          judgeNamePublic: false,
          termsAcceptedAt: accepted.termsAcceptedAt,
          termsVersion: accepted.termsVersion,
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
          bigWave: enrollment.enrolled,
          termsAcceptedAt: accepted.termsAcceptedAt,
          termsVersion: accepted.termsVersion,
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
      if (!existing || !samePassword) return { error: "An account with that email already exists." };
      return signInAccount(
        email,
        parsed.data.password,
        existing.accountStatus === "PENDING_GUARDIAN" ? "/guardian" : "/judge",
        "Account created, but sign-in failed. Try signing in.",
      );
    }
    throw error;
  }

  return signInAccount(
    email,
    parsed.data.password,
    decision.pending ? "/guardian" : "/judge",
    "Account created, but sign-in failed. Try signing in.",
  );
}
