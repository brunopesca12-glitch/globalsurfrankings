import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { worldBoardHref } from "@/lib/board-link";
import { themeBySlug } from "@/lib/catalogue";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { getPublicAthlete, getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { formatPoints, shownPlace, sexLabel, verificationBadge } from "@/lib/format";
import { placementPoints } from "@/lib/points";
import { athleteAccess, openGraphForPrivate, pageRobots } from "@/lib/minor-privacy";
import { SEASON_POINTS_NOTE } from "@/lib/season-rank";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const athlete = await prisma.athlete.findUnique({
    where: { slug },
    select: { birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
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
  return {
    title: privateProfile ? "Ranked privately" : "Athlete",
    robots: pageRobots(privateProfile),
    openGraph: privateProfile
      ? { title: "Global Surf Rankings", images: graph.images }
      : undefined,
  };
}

export default async function AthletePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const athlete = await getPublicAthlete(slug);
  if (!athlete) notFound();
  const account = await prisma.user.findUnique({
    where: { id: athlete.userId },
    select: { accountStatus: true, signedUpMinor: true, publicOptIn: true },
  });
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });
  if (!access.publicProfile) notFound();
  const category = categoryFor(athlete.birthDate, parseDateOnly(SEASON_ONE.ageAsOf)!);
  const points = pointsForAthlete(await getSeasonRankings(), athlete.id);
  const places = await Promise.all(
    athlete.entries.map(async (entry) => {
      if (!entry.placement) return "Awaiting verdict";
      const field = await prisma.entry.count({
        where: {
          status: "PLACED",
          themeId: entry.themeId,
          category: entry.category,
          sex: athlete.sex,
          isoYear: entry.isoYear,
          isoWeek: entry.isoWeek,
          seasonId: entry.seasonId,
        },
      });
      return shownPlace({ place: entry.placement.place, points: placementPoints(entry.placement.place, field) });
    }),
  );

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      {verificationBadge({ tier: athlete.verification, verifiedAt: athlete.verifiedAt }) ? (
        <p className="text-xs uppercase tracking-[0.22em] text-gold">
          {verificationBadge({ tier: athlete.verification, verifiedAt: athlete.verifiedAt })}
        </p>
      ) : null}
      <h1 className="mt-2 font-serif text-5xl">{athlete.displayName}</h1>
      <p className="mt-3 text-ink/75">
        Age division {CATEGORY_LABEL[category]}. Gender division {sexLabel(athlete.sex)}.
        {athlete.city ? ` · ${athlete.city}` : ""}
        {athlete.country ? ` · ${athlete.country}` : ""}
        {athlete.club ? ` · ${athlete.club}` : ""}
      </p>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        {[["Season points", formatPoints(points)]].map(([label, value]) => (
          <div key={label} className="border border-line bg-white px-3 py-3">
            <dt className="text-xs uppercase tracking-wider text-ink/55">{label}</dt>
            <dd className="mt-1 font-serif text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink/60">{SEASON_POINTS_NOTE}</p>
      {athlete.bio ? <p className="mt-4 max-w-xl">{athlete.bio}</p> : null}
      {athlete.hashtags.length > 0 ? (
        <p className="mt-4 flex flex-wrap gap-2 text-sm">
          {athlete.hashtags.map((tag) => (
            <Link key={tag} href={`/hashboards/${tag}`} className="border border-line px-2 py-1 hover:border-ocean">
              #{tag}
            </Link>
          ))}
        </p>
      ) : null}
      <h2 className="mt-10 font-serif text-3xl">Placements</h2>
      <ul className="mt-4 space-y-2">
        {athlete.entries.length === 0 ? (
          <li className="text-sm text-ink/60">No published place yet.</li>
        ) : (
          athlete.entries.map((entry, index) => (
            <li key={entry.id} className="border border-line bg-white px-3 py-3 text-sm">
              <Link
                href={worldBoardHref(entry.theme.slug, entry.category, athlete.sex)}
                className="hover:text-ocean"
              >
                {places[index] && places[index] !== "Awaiting verdict" ? `${places[index]} · ` : ""}
                {themeBySlug(entry.theme.slug)?.name ?? entry.theme.name}
              </Link>
              <span className="text-ink/60"> · {CATEGORY_LABEL[entry.category]}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
