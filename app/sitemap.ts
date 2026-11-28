import type { MetadataRoute } from "next";
import { THEMES } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { athleteAccess, indexablePaths } from "@/lib/minor-privacy";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPaths = [
    "/",
    "/about",
    "/rules",
    "/terms",
    "/privacy",
    "/calendar",
    "/ranking",
    "/videos",
    "/hashboards",
    "/sign-in",
    "/sign-up",
    ...THEMES.map((theme) => `/board/${theme.slug}`),
  ];
  const athletes = await prisma.athlete.findMany({
    select: { slug: true, birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
  });
  const videos = await prisma.entry.findMany({
    where: { status: "PLACED" },
    select: {
      id: true,
      athlete: { select: { birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } } },
    },
  });
  const people = [
    ...athletes.map((athlete) => ({
      path: `/athlete/${athlete.slug}`,
      indexable: athleteAccess({
        birthDate: athlete.birthDate,
        accountStatus: athlete.user.accountStatus,
        signedUpMinor: athlete.user.signedUpMinor,
        publicOptIn: athlete.user.publicOptIn,
      }).publicProfile,
    })),
    ...videos.map((video) => ({
      path: `/videos/${video.id}`,
      indexable: athleteAccess({
        birthDate: video.athlete.birthDate,
        accountStatus: video.athlete.user.accountStatus,
        signedUpMinor: video.athlete.user.signedUpMinor,
        publicOptIn: video.athlete.user.publicOptIn,
      }).publicVideo,
    })),
  ];
  const paths = indexablePaths({ staticPaths, people });
  return paths.map((path) => ({
    url: `https://gsr.surf${path}`,
    lastModified: now,
    changeFrequency: path === "/" || path === "/ranking" || path === "/videos" ? "daily" : "weekly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
