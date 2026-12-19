import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AthleteProfileView } from "@/components/athlete/AthleteProfileView";
import { athleteCardPngPath, getAthleteCard } from "@/lib/athlete-card";
import { prisma } from "@/lib/db";
import { athleteAccess, openGraphForPrivate, pageRobots } from "@/lib/minor-privacy";
import { getLocale, localeFromCookieAndLanguage } from "@/lib/locale";
import { loadAthleteRankedWaves } from "@/lib/published-waves";
import { isPublicHandle } from "@/lib/reserved-handles";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const athlete = await prisma.athlete.findUnique({
    where: { slug },
    select: { displayName: true, birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
  });
  const privateProfile = athlete
    ? !athleteAccess({
        birthDate: athlete.birthDate,
        accountStatus: athlete.user.accountStatus,
        signedUpMinor: athlete.user.signedUpMinor,
        publicOptIn: athlete.user.publicOptIn,
      }).publicProfile
    : false;
  const graph = openGraphForPrivate();
  const locale = (await getLocale()) === "pt" ? "pt" : "en";
  const image = athleteCardPngPath(slug, "og", locale);
  return {
    title: privateProfile ? "Ranked privately" : (athlete?.displayName?.trim() || slug || "Athlete"),
    robots: pageRobots(privateProfile),
    openGraph: privateProfile
      ? { title: "Global Surf Rankings", images: graph.images }
      : {
          title: athlete ? `${athlete.displayName} · Global Surf Rankings` : "Global Surf Rankings",
          images: [{ url: image, width: 1200, height: 630 }],
        },
    twitter: privateProfile
      ? { card: "summary", images: graph.images }
      : { card: "summary_large_image", images: [image] },
  };
}

async function viewer() {
  try {
    const { auth } = await import("@/lib/auth");
    return await auth();
  } catch {
    return null;
  }
}

/**
 * Perfil v2: the page is the card. Top nav, scaled post card, three actions.
 */
export default async function AthletePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isPublicHandle(slug)) notFound();
  const found = await prisma.athlete.findUnique({
    where: { slug },
    select: {
      userId: true,
      birthDate: true,
      user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
    },
  });
  if (!found) notFound();
  const access = athleteAccess({
    birthDate: found.birthDate,
    accountStatus: found.user.accountStatus,
    signedUpMinor: found.user.signedUpMinor,
    publicOptIn: found.user.publicOptIn,
  });
  const session = await viewer();
  const owner = Boolean(session?.user?.id && session.user.id === found.userId);
  if (!access.publicProfile && !owner) notFound();
  const locale = (await getLocale()) === "pt" ? "pt" : await localeFromCookieAndLanguage();
  const card = await getAthleteCard(slug, locale === "pt" ? "pt" : "en", { allowPrivate: owner });
  if (!card) notFound();
  const athlete = await prisma.athlete.findUnique({ where: { slug }, select: { id: true } });
  const waves = athlete ? await loadAthleteRankedWaves(athlete.id, { owner }) : [];
  return <AthleteProfileView data={card} locale={locale === "pt" ? "pt" : "en"} waves={waves} />;
}
