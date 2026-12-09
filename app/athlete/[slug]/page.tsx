import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfilePanel } from "@/components/owner/ProfilePanel";
import { WavesPanel } from "@/components/owner/WavesPanel";
import { ShareProfile } from "@/components/ShareProfile";
import { DraftTag } from "@/components/DraftTag";
import { athletePagePath, strongestModality, visitorWaves } from "@/lib/athlete-card";
import { worldBoardHref } from "@/lib/board-link";
import { THEMES, themeBySlug } from "@/lib/catalogue";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { getAthleteByUser, getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { formatPoints, publishedWavePoints, shownPlace, sexLabel, verificationBadge } from "@/lib/format";
import { athleteAccess, openGraphForPrivate, pageRobots } from "@/lib/minor-privacy";
import { SEASON_POINTS_NOTE, SEASON_POINTS_NOTE_PT } from "@/lib/season-rank";
import { getLocale, localeFromCookieAndLanguage } from "@/lib/locale";
import { countryName } from "@/lib/countries";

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
  return {
    title: privateProfile ? "Ranked privately" : (athlete?.displayName ?? "Athlete"),
    robots: pageRobots(privateProfile),
    openGraph: privateProfile
      ? { title: "Global Surf Rankings", images: graph.images }
      : { title: athlete ? `${athlete.displayName} · Global Surf Rankings` : "Global Surf Rankings" },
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
 * One page per athlete, public, no login (Bruno 09/12 10:25, 10:27): the business card and the season's
 * inventory. Same page, two views: the signed-in owner also gets the edit form, judging duty, hold
 * reason, receipt, wallet and "Your data". A profile that cannot be public stays "not found" for visitors.
 */
export default async function AthletePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await prisma.athlete.findUnique({ where: { slug }, select: { userId: true } });
  if (!found) notFound();
  const athlete = await getAthleteByUser(found.userId);
  if (!athlete) notFound();
  const account = await prisma.user.findUnique({
    where: { id: athlete.userId },
    select: { accountStatus: true, birthDate: true, role: true, signedUpMinor: true, publicOptIn: true },
  });
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });
  const session = await viewer();
  const owner = Boolean(session?.user?.id && session.user.id === athlete.userId);
  if (!access.publicProfile && !owner) notFound();
  const locale = (await getLocale()) === "pt" ? "pt" : await localeFromCookieAndLanguage();
  const pt = locale === "pt";
  const category = categoryFor(athlete.birthDate, parseDateOnly(SEASON_ONE.ageAsOf)!);
  const editions = await getSeasonRankings().catch(() => new Map());
  const points = pointsForAthlete(editions, athlete.id);
  const strongest = strongestModality(editions, athlete.id, THEMES.map((theme) => theme.slug));
  const strongestName = strongest ? ((pt ? themeBySlug(strongest)?.namePt : themeBySlug(strongest)?.name) ?? strongest) : "—";
  const badge = verificationBadge({ tier: athlete.verification, verifiedAt: athlete.verifiedAt, locale });
  const showPublicFields = access.publicProfile;
  const waves = visitorWaves(athlete.entries);
  // Bruno 09/12 10:26: a wave with no public video never shows to visitors.
  const placed = access.publicVideo ? waves.placed.filter((entry) => Boolean(entry.videoUrl)) : [];

  return (
    <div className="mx-auto max-w-3xl px-5 py-12" data-testid={owner ? "athlete-owner-view" : "athlete-visitor-view"}>
      <div className="flex items-start justify-between gap-4">
        <div>
          {badge ? <p className="text-xs uppercase tracking-[0.22em] text-gold">{badge}</p> : null}
          <h1 className="mt-2 font-serif text-5xl">{athlete.displayName}</h1>
        </div>
        {showPublicFields ? (
          <ShareProfile path={athletePagePath(athlete.slug)} title={`${athlete.displayName} · GSR`} copiedLabel={pt ? "Link copiado" : "Link copied"} />
        ) : null}
      </div>
      <p className="mt-3 text-ink/75">
        {CATEGORY_LABEL[category]}. {pt ? "Divisão" : "Gender division"} {sexLabel(athlete.sex, locale)}.
        {showPublicFields && athlete.city ? ` · ${athlete.city}` : ""}
        {showPublicFields && athlete.country ? ` · ${countryName(athlete.country, locale)}` : ""}
        {showPublicFields && athlete.club ? ` · ${athlete.club}` : ""}
      </p>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        {[
          [pt ? "Pontos da temporada" : "Season points", formatPoints(points)],
          [pt ? "Ponto forte" : "Strongest", strongestName],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] px-3 py-3">
            <dt className="flex items-center gap-2 text-xs uppercase tracking-wider text-ink/55">
              {label}
              {label === "Strongest" || label === "Ponto forte" ? <DraftTag /> : null}
            </dt>
            <dd className="mt-1 font-serif text-2xl" data-testid={label === "Strongest" || label === "Ponto forte" ? "athlete-strongest" : "athlete-points"}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink/60">{pt ? SEASON_POINTS_NOTE_PT : SEASON_POINTS_NOTE}</p>
      {showPublicFields && athlete.bio ? <p className="mt-4 max-w-xl">{athlete.bio}</p> : null}
      {showPublicFields && athlete.hashtags.length > 0 ? (
        <p className="mt-4 flex flex-wrap gap-2 text-sm">
          {athlete.hashtags.map((tag) => (
            <Link key={tag} href={`/hashboards/${tag}`} className="rounded-md border border-[#d9dde0] px-2 py-1 hover:border-ocean">
              #{tag}
            </Link>
          ))}
        </p>
      ) : null}

      <h2 className="mt-10 font-serif text-3xl">{pt ? "Ondas da temporada" : "Season waves"}</h2>
      <ul className="mt-4 space-y-2" data-testid="athlete-waves">
        {placed.length === 0 && waves.entered.length === 0 ? (
          <li className="text-sm text-ink/60">{pt ? "Nenhuma onda ainda." : "No waves yet."}</li>
        ) : null}
        {waves.entered.map((week) => (
          <li key={`${week.isoYear}-${week.isoWeek}`} data-testid="athlete-entered" className="rounded-[10px] border border-[#d9dde0] bg-white px-3 py-3 text-sm text-ink/75">
            {pt
              ? `${week.count} ${week.count === 1 ? "onda inscrita" : "ondas inscritas"} · resultado na segunda`
              : `${week.count} ${week.count === 1 ? "wave entered" : "waves entered"} · result Monday`}
          </li>
        ))}
        {placed.map((entry) => {
          const place = shownPlace({ place: entry.placement?.place ?? null, points: publishedWavePoints(entry) }, locale);
          return (
            <li key={entry.id} className="rounded-[10px] border border-[#d9dde0] bg-white px-3 py-3 text-sm">
              <Link href={worldBoardHref(entry.theme.slug, entry.category, athlete.sex)} className="hover:text-ocean">
                {place ? `${place} · ` : ""}
                {(pt ? themeBySlug(entry.theme.slug)?.namePt : themeBySlug(entry.theme.slug)?.name) ?? entry.theme.name}
              </Link>
              <span className="text-ink/60">
                {" "}· {CATEGORY_LABEL[entry.category]} · {formatPoints(publishedWavePoints(entry))} pts
              </span>
              {" · "}
              <Link href={`/videos/${entry.id}`} className="text-ocean underline" data-testid="athlete-watch">
                {pt ? "Ver onda" : "Watch wave"}
              </Link>
            </li>
          );
        })}
      </ul>

      {owner && session?.user && account ? (
        <>
          <WavesPanel locale={locale} session={{ user: { id: session.user.id!, role: session.user.role } }} athlete={athlete} />
          <ProfilePanel locale={locale} session={{ user: { id: session.user.id!, role: session.user.role } }} account={account} athlete={athlete} />
        </>
      ) : null}
    </div>
  );
}
