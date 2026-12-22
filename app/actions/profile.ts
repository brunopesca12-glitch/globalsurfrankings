"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { redirectToSignIn, redirectKeepingLocale } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { parseHashtagField } from "@/lib/leaderboard";
import { isReservedSubrankingTag, RESERVED_SUBRANKING_MESSAGE } from "@/lib/reserved-subranking-tags";
import { saoPauloToday } from "@/lib/age";
import { planDobCorrection } from "@/lib/dob-correction";
import { readMinimumAge } from "@/lib/min-age";
import { eraseAccount } from "@/lib/erasure";
import { athleteAccess } from "@/lib/minor-privacy";
import { minorNickname, NICKNAME_MESSAGE } from "@/lib/nickname";
import { allocateHandle } from "@/lib/slug";
import { profileCountryUpdate } from "@/lib/profile-asks";
import { parseWallet, walletFieldEnabled } from "@/lib/wallet";
import { selfRetagBlocked } from "@/lib/subranking-removal-store";
import { appNow } from "@/lib/qa-clock";
import {
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  displayNameChangeAllowed,
  displayNameCooldownMessage,
  displayNameUnlockAt,
} from "@/lib/display-name";

export type ProfileState = { error: string | null; saved: boolean };

function formLocale(formData: FormData): "en" | "pt" {
  return formData.get("locale") === "pt" ? "pt" : "en";
}

function say(locale: "en" | "pt", en: string, pt: string): string {
  return locale === "pt" ? pt : en;
}

const profileSchema = z.object({
  displayName: z.string().trim().min(DISPLAY_NAME_MIN).max(DISPLAY_NAME_MAX),
  city: z.string().trim().max(80),
  club: z.string().trim().max(80),
  bio: z.string().trim().max(280),
  hashtags: z.string().max(200),
  walletNetwork: z.string().optional(),
  walletAddress: z.string().optional(),
});

function revalidateAthleteSurfaces(slug: string) {
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  revalidatePath(`/athlete/${slug}`);
  revalidatePath(`/pt/athlete/${slug}`);
  revalidatePath(`/athlete/${slug}/card.png`);
  revalidatePath(`/athlete/${slug}/opengraph-image`);
  revalidatePath(`/pt/athlete/${slug}/opengraph-image`);
  revalidatePath("/ranking");
  revalidatePath("/pt/ranking");
  revalidatePath("/");
  revalidatePath("/pt");
  revalidatePath("/waves");
  revalidatePath("/pt/waves");
  revalidatePath("/my-waves");
  revalidatePath("/pt/my-waves");
  revalidateTag("athlete-card");
  revalidateTag(`athlete-card-${slug}`);
}

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const locale = formLocale(formData);
  const session = await auth();
  if (!session?.user) return { error: say(locale, "Sign in to edit your profile.", "Entre para editar seu perfil."), saved: false };
  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id } });
  if (!athlete) return { error: say(locale, "The house does not compete.", "A casa não compete."), saved: false };

  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    city: String(formData.get("city") ?? ""),
    club: String(formData.get("club") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    hashtags: String(formData.get("hashtags") ?? ""),
    walletNetwork: String(formData.get("walletNetwork") ?? ""),
    walletAddress: String(formData.get("walletAddress") ?? ""),
  });
  if (!parsed.success) return { error: say(locale, "Check the fields.", "Confira os campos."), saved: false };

  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { birthDate: true, accountStatus: true, signedUpMinor: true, publicOptIn: true },
  });
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });
  if (account?.accountStatus === "PENDING_GUARDIAN") {
    return { error: say(locale, "Your guardian has not accepted yet.", "Seu responsável ainda não aceitou."), saved: false };
  }
  // The adult form shows nickname, city, club, hashtags, and a note. Country is not on that
  // form once signup stored one, and sex is never on it. A private profile shows none of
  // country, city, club, note, or hashtags. Posted copies of those are ignored.
  const country = profileCountryUpdate({
    publicProfile: access.publicProfile,
    existing: athlete.country,
    submitted: formData.get("country") == null ? null : String(formData.get("country")),
  });
  if (country == null) {
    return {
      error: say(locale, "Select a country.", "Selecione um país."),
      saved: false,
    };
  }
  const displayName = access.publicProfile ? parsed.data.displayName : minorNickname(parsed.data.displayName);
  if (!displayName) {
    return {
      error: say(locale, NICKNAME_MESSAGE, "Use um apelido: um nome, ou um nome e uma inicial. Não um nome civil completo."),
      saved: false,
    };
  }
  const nameChanged = displayName !== athlete.displayName;
  const now = appNow();
  const changedAt = athlete.displayNameChangedAt;
  if (nameChanged && changedAt && !displayNameChangeAllowed(changedAt, now)) {
    return {
      error: displayNameCooldownMessage(displayNameUnlockAt(changedAt), locale),
      saved: false,
    };
  }

  const saveWallet = access.wallet && walletFieldEnabled();
  const walletText = saveWallet ? (parsed.data.walletAddress?.trim() ?? "") : "";
  const wallet = walletText ? parseWallet(parsed.data.walletNetwork ?? "", walletText) : null;
  if (walletText && !wallet) {
    return {
      error: say(
        locale,
        "That wallet address does not match the network. Paste the public address only.",
        "Esse endereço de carteira não corresponde à rede. Cole só o endereço público.",
      ),
      saved: false,
    };
  }

  const hashtags = access.publicProfile ? parseHashtagField(parsed.data.hashtags).slice(0, 8) : [];
  if (access.publicProfile && hashtags.some((tag) => isReservedSubrankingTag(tag))) {
    return {
      error: say(locale, RESERVED_SUBRANKING_MESSAGE, RESERVED_SUBRANKING_MESSAGE),
      saved: false,
    };
  }
  if (access.publicProfile && (await selfRetagBlocked(athlete.id, hashtags)).length > 0) {
    return {
      error: say(
        locale,
        "That sub-ranking removed your tag. You cannot put it back yourself.",
        "Esse sub-ranking retirou a sua tag. Você não pode colocá-la de volta sozinho.",
      ),
      saved: false,
    };
  }

  await prisma.athlete.update({
    where: { id: athlete.id },
    data: {
      displayName,
      ...(nameChanged ? { displayNameChangedAt: now } : {}),
      city: access.publicProfile ? parsed.data.city || null : null,
      club: access.publicProfile ? parsed.data.club || null : null,
      country,
      bio: access.publicProfile ? parsed.data.bio || null : null,
      hashtags,
      ...(saveWallet
        ? {
            walletNetwork: wallet?.network ?? null,
            walletAddress: wallet?.address ?? null,
          }
        : {}),
    },
  });
  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name: displayName,
      judgeNamePublic: access.judgeNamePublic ? undefined : false,
    },
  });

  revalidateAthleteSurfaces(athlete.slug);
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
  const locale = formLocale(formData);
  const session = await auth();
  if (!session?.user) return { error: say(locale, "Sign in to edit your profile.", "Entre para editar seu perfil."), saved: false };
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, accountStatus: true, birthDate: true, signedUpMinor: true, publicOptIn: true, athlete: { select: { id: true } } },
  });
  if (!user) return { error: say(locale, "Sign in to edit your profile.", "Entre para editar seu perfil."), saved: false };
  if (user.accountStatus === "PENDING_GUARDIAN") {
    return { error: say(locale, "Your guardian has not accepted yet.", "Seu responsável ainda não aceitou."), saved: false };
  }
  if (user.athlete) return { error: say(locale, "Your profile is already open.", "Seu perfil já está aberto."), saved: false };
  if (!user.birthDate) return { error: say(locale, "Date of birth is missing.", "Falta a data de nascimento."), saved: false };
  const access = athleteAccess({
    birthDate: user.birthDate,
    accountStatus: "ACTIVE",
    signedUpMinor: user.signedUpMinor,
    publicOptIn: user.publicOptIn,
  });

  let sex: "M" | "W";
  let country = "";
  let city: string | null = null;
  let club: string | null = null;
  if (access.publicProfile) {
    const parsed = completeSchema.safeParse({
      sex: formData.get("sex"),
      country: formData.get("country"),
      city: String(formData.get("city") ?? ""),
      club: String(formData.get("club") ?? ""),
    });
    if (!parsed.success) {
      return {
        error: say(
          locale,
          "Choose a gender division (Men / Women) and a two-letter country.",
          "Escolha uma divisão de gênero (Masculino / Feminino) e um código de país de duas letras.",
        ),
        saved: false,
      };
    }
    sex = parsed.data.sex;
    country = parsed.data.country.toUpperCase();
    city = parsed.data.city || null;
    club = parsed.data.club || null;
  } else {
    const posted = formData.get("sex");
    if (posted !== "M" && posted !== "W") {
      return {
        error: say(
          locale,
          "Choose a gender division (Men / Women).",
          "Escolha a divisão de gênero (Masculino / Feminino).",
        ),
        saved: false,
      };
    }
    // Under 18 the form does not ask for country, city, club, a note, or hashtags.
    // A posted value is ignored. Country stays blank until a public profile can save one.
    sex = posted;
  }

  const slug = await allocateHandle(user.name, async (handle) =>
    Boolean(await prisma.athlete.findUnique({ where: { slug: handle } })),
  );
  await prisma.athlete.create({
    data: {
      userId: user.id,
      displayName: user.name,
      slug,
      sex,
      birthDate: user.birthDate,
      country,
      city,
      club,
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
      judgeNamePublic: access.judgeNamePublic ? undefined : false,
    },
  });
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  return { error: null, saved: true };
}

/** Desk correction of a date of birth. The athlete's own form cannot do this. */
export async function correctBirthDate(formData: FormData) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN" || session.user.amr !== "passkey") return redirectToSignIn(await getLocale());
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const proposed = String(formData.get("birthDate") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const today = saoPauloToday();
  if (!email || !parseDateOnly(proposed) || proposed >= today) redirect("/admin/privacy?saved=birth");
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      birthDate: true,
      athlete: { select: { id: true, birthDate: true } },
      guardianConsents: { where: { revokedAt: null }, select: { id: true }, take: 1 },
    },
  });
  if (!user) redirect("/admin/privacy?saved=birth");
  const current = (user.athlete?.birthDate ?? user.birthDate)?.toISOString().slice(0, 10) ?? proposed;
  const plan = planDobCorrection({
    previousIso: current,
    nextIso: proposed,
    todayIso: today,
    hasGuardianConsent: user.guardianConsents.length > 0,
    reason,
    minAge: readMinimumAge(),
  });
  await prisma.dobAudit.create({
    data: {
      userId: user.id,
      actorId: session.user.id,
      previousBirth: current,
      nextBirth: proposed,
      reason: reason.trim(),
      outcome: plan.outcome,
    },
  });
  if (plan.outcome === "reject") redirect("/admin/privacy?saved=birth");
  if (plan.outcome === "erase") {
    await eraseAccount(user.id);
    redirect("/admin/privacy?saved=erased");
  }
  const birthDate = new Date(`${proposed}T00:00:00.000Z`);
  if (plan.outcome === "pending") {
    await prisma.user.update({
      where: { id: user.id },
      data: { birthDate, accountStatus: "PENDING_GUARDIAN", signedUpMinor: true, publicOptIn: false },
    });
  } else {
    await prisma.user.update({
      where: { id: user.id },
      data: { birthDate, signedUpMinor: plan.signedUpMinor },
    });
  }
  if (user.athlete) {
    await prisma.athlete.update({ where: { id: user.athlete.id }, data: { birthDate } });
  }
  revalidatePath("/admin/privacy");
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  redirect("/admin/privacy?saved=birth");
}

export async function optInPublicProfile(): Promise<void> {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { birthDate: true, signedUpMinor: true, accountStatus: true, athlete: { select: { birthDate: true } } },
  });
  if (!user || user.accountStatus !== "ACTIVE") redirectKeepingLocale("/profile", await getLocale());
  const birth = user.athlete?.birthDate ?? user.birthDate;
  const access = athleteAccess({
    birthDate: birth,
    accountStatus: "ACTIVE",
    signedUpMinor: user.signedUpMinor,
    publicOptIn: false,
  });
  if (access.band !== "18+") redirectKeepingLocale("/profile", await getLocale());
  await prisma.user.update({ where: { id: session.user.id }, data: { publicOptIn: true } });
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  redirectKeepingLocale("/profile", await getLocale());
}
