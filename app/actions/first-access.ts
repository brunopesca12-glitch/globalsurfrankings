"use server";

import { redirect } from "next/navigation";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decideSignup, saoPauloToday } from "@/lib/age";
import { parseDateOnly } from "@/lib/category";
import { isSignupCountry } from "@/lib/signup-form";
import { allocateHandle } from "@/lib/slug";
import { adultTermsAcceptance, termsBoxChecked, TERMS_REQUIRED } from "@/lib/legal";
import { readSpot } from "@/lib/envelope";
import { headers } from "next/headers";
import { clientIpFromHeaders, takeRateLimit } from "@/lib/rate-limit";

export type FirstAccessState = { error: string | null };

export async function completeFirstAccess(_prev: FirstAccessState, formData: FormData): Promise<FirstAccessState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first." };
  try {
    const limited = await takeRateLimit("first-access", clientIpFromHeaders(await headers()));
    if (!limited.ok) return { error: "Too many attempts. Try again later." };
  } catch {
    // A missing request store does not block the second step.
  }
  const birthIso = String(formData.get("birthDate") ?? "");
  const home = readSpot(formData.get("homeBreak"));
  const sex = formData.get("sex") === "W" ? "W" : formData.get("sex") === "M" ? "M" : null;
  const country = String(formData.get("country") ?? "").toUpperCase();
  const nickname = String(formData.get("displayName") ?? "").trim();
  if (!parseDateOnly(birthIso)) return { error: "Enter a valid date of birth." };
  if (!home.ok || !home.spot) return { error: "Name the spot where you surf." };
  if (!sex) return { error: "Choose men or women." };
  if (!isSignupCountry(country)) return { error: "Choose a country." };
  if (nickname.length < 2) return { error: "Choose a nickname." };
  if (!termsBoxChecked(formData.get("terms"))) return { error: TERMS_REQUIRED };

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, role: true } });
  if (!user || user.role === "ADMIN") return { error: "This account cannot complete that step." };
  const decision = decideSignup({
    birthIso,
    todayIso: saoPauloToday(),
    email: user.email,
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
  });
  if (!decision.ok) return { error: decision.error };
  const birthDate = parseDateOnly(birthIso)!;
  const signedUpMinor = decision.band !== "18+";
  const slug = await allocateHandle(nickname, async (handle) => Boolean(await prisma.athlete.findUnique({ where: { slug: handle } })));
  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name: nickname,
      birthDate,
      signedUpMinor,
      publicOptIn: true,
      accountStatus: "ACTIVE",
      ...adultTermsAcceptance(),
      ...(decision.guardianEmail
        ? {
            guardian: {
              upsert: {
                create: { email: decision.guardianEmail, signupBand: decision.band },
                update: { email: decision.guardianEmail, signupBand: decision.band },
              },
            },
          }
        : {}),
      athlete: {
        upsert: {
          create: {
            displayName: nickname,
            slug,
            sex,
            birthDate,
            country,
            homeBreak: home.spot,
            hashtags: [],
          },
          update: {
            displayName: nickname,
            sex,
            birthDate,
            country,
            homeBreak: home.spot,
          },
        },
      },
    },
  });
  redirect((await getLocale()) === "pt" ? "/pt" : "/");
}
