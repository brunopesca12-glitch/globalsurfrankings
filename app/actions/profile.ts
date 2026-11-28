"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { normalizeHashtag } from "@/lib/leaderboard";
import { bigWaveEnrollment, isBigWaveModality } from "@/lib/big-wave";
import { accessForBirth, isoDate, resolveBirthDate } from "@/lib/minor-privacy";
import { slugify } from "@/lib/slug";
import { parseWallet } from "@/lib/wallet";

export type ProfileState = { error: string | null; saved: boolean };

const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80),
  club: z.string().trim().max(80),
  country: z.string().trim().regex(/^[A-Za-z]{2}$/),
  bio: z.string().trim().max(280),
  hashtags: z.string().max(200),
  walletNetwork: z.string().optional(),
  walletAddress: z.string().optional(),
});

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const session = await auth();
  if (!session?.user) return { error: "Sign in to edit your profile.", saved: false };
  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id } });
  if (!athlete) return { error: "The house does not compete.", saved: false };

  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    city: String(formData.get("city") ?? ""),
    club: String(formData.get("club") ?? ""),
    country: formData.get("country"),
    bio: String(formData.get("bio") ?? ""),
    hashtags: String(formData.get("hashtags") ?? ""),
    walletNetwork: String(formData.get("walletNetwork") ?? ""),
    walletAddress: String(formData.get("walletAddress") ?? ""),
  });
  if (!parsed.success) return { error: "Check the fields.", saved: false };

  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { birthDate: true, accountStatus: true },
  });
  const access = accessForBirth(athlete.birthDate, account?.accountStatus ?? "ACTIVE");
  if (account?.accountStatus === "PENDING_GUARDIAN") {
    return { error: "Your guardian has not accepted yet.", saved: false };
  }
  const enrollment = bigWaveEnrollment({
    birthIso: athlete.birthDate.toISOString().slice(0, 10),
    onIso: new Date().toISOString().slice(0, 10),
    requested: formData.get("bigWave") === "on" || isBigWaveModality(String(formData.get("modality") ?? "")),
  });
  if (!enrollment.ok) return { error: enrollment.error, saved: false };

  const keptBirth = resolveBirthDate(
    athlete.birthDate.toISOString().slice(0, 10),
    String(formData.get("birthDate") ?? ""),
    "user",
  );

  const walletText = access.wallet ? (parsed.data.walletAddress?.trim() ?? "") : "";
  const wallet = walletText ? parseWallet(parsed.data.walletNetwork ?? "", walletText) : null;
  if (walletText && !wallet) {
    return { error: "That wallet address does not match the network. Paste the public address only.", saved: false };
  }

  const hashtags = [...new Set(parsed.data.hashtags.split(",").map(normalizeHashtag).filter(Boolean))].slice(0, 8);

  await prisma.athlete.update({
    where: { id: athlete.id },
    data: {
      displayName: parsed.data.displayName,
      birthDate: new Date(`${keptBirth.birthDate}T00:00:00.000Z`),
      city: parsed.data.city || null,
      club: parsed.data.club || null,
      country: parsed.data.country.toUpperCase(),
      bio: parsed.data.bio || null,
      hashtags,
      walletNetwork: access.wallet ? (wallet?.network ?? null) : null,
      walletAddress: access.wallet ? (wallet?.address ?? null) : null,
    },
  });
  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name: parsed.data.displayName,
      birthDate: new Date(`${keptBirth.birthDate}T00:00:00.000Z`),
      bigWave: enrollment.enrolled,
      judgeNamePublic: access.judgeNamePublic ? undefined : false,
    },
  });

  revalidatePath("/profile");
  revalidatePath(`/athlete/${athlete.slug}`);
  return { error: null, saved: true };
}

const completeSchema = z.object({
  sex: z.enum(["M", "W"]),
  country: z.string().trim().regex(/^[A-Za-z]{2}$/),
  city: z.string().trim().max(80),
  club: z.string().trim().max(80),
});

/** Edition and country, after a guardian has accepted. Date of birth is copied, not chosen again. */
export async function completeAthleteProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const session = await auth();
  if (!session?.user) return { error: "Sign in to edit your profile.", saved: false };
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, accountStatus: true, birthDate: true, athlete: { select: { id: true } } },
  });
  if (!user) return { error: "Sign in to edit your profile.", saved: false };
  if (user.accountStatus === "PENDING_GUARDIAN") return { error: "Your guardian has not accepted yet.", saved: false };
  if (user.athlete) return { error: "Your profile is already open.", saved: false };
  if (!user.birthDate) return { error: "Date of birth is missing. Ask the desk.", saved: false };
  const enrollment = bigWaveEnrollment({
    birthIso: isoDate(user.birthDate),
    onIso: isoDate(new Date()),
    requested: formData.get("bigWave") === "on" || isBigWaveModality(String(formData.get("modality") ?? "")),
  });
  if (!enrollment.ok) return { error: enrollment.error, saved: false };

  const parsed = completeSchema.safeParse({
    sex: formData.get("sex"),
    country: formData.get("country"),
    city: String(formData.get("city") ?? ""),
    club: String(formData.get("club") ?? ""),
  });
  if (!parsed.success) return { error: "Choose an edition and a two-letter country.", saved: false };

  const access = accessForBirth(user.birthDate, "ACTIVE");
  const base = slugify(user.name);
  const taken = await prisma.athlete.findUnique({ where: { slug: base } });
  const slug = taken ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
  await prisma.athlete.create({
    data: {
      userId: user.id,
      displayName: user.name,
      slug,
      sex: parsed.data.sex,
      birthDate: user.birthDate,
      country: parsed.data.country.toUpperCase(),
      city: parsed.data.city || null,
      club: parsed.data.club || null,
      verification: "VERIFIED",
      hashtags: [],
      judgingDutyCurrent: true,
      walletNetwork: null,
      walletAddress: null,
    },
  });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      bigWave: enrollment.enrolled,
      judgeNamePublic: access.judgeNamePublic ? undefined : false,
    },
  });
  revalidatePath("/profile");
  return { error: null, saved: true };
}

/** Desk correction of a date of birth. The athlete's own form cannot do this. */
export async function correctBirthDate(formData: FormData) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") redirect("/sign-in");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const proposed = String(formData.get("birthDate") ?? "");
  const next = parseDateOnly(proposed);
  if (!email || !next || proposed >= new Date().toISOString().slice(0, 10)) redirect("/admin/privacy?saved=birth");
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, birthDate: true, athlete: { select: { id: true, birthDate: true } } },
  });
  if (!user) redirect("/admin/privacy?saved=birth");
  const current = (user.athlete?.birthDate ?? user.birthDate)?.toISOString().slice(0, 10) ?? proposed;
  const resolved = resolveBirthDate(current, proposed, "desk");
  if (!parseDateOnly(resolved.birthDate)) redirect("/admin/privacy?saved=birth");
  const birthDate = new Date(`${resolved.birthDate}T00:00:00.000Z`);
  const stillAdult = bigWaveEnrollment({
    birthIso: resolved.birthDate,
    onIso: new Date().toISOString().slice(0, 10),
    requested: true,
  }).ok;
  await prisma.user.update({
    where: { id: user.id },
    data: { birthDate, bigWave: stillAdult ? undefined : false },
  });
  if (user.athlete) {
    await prisma.athlete.update({ where: { id: user.athlete.id }, data: { birthDate } });
  }
  revalidatePath("/admin/privacy");
  revalidatePath("/profile");
  redirect("/admin/privacy?saved=birth");
}
