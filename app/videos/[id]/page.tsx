import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlagWave } from "@/components/FlagWave";
import { WavePlayer } from "@/components/WavePlayer";
import { auth } from "@/lib/auth";
import { themeBySlug } from "@/lib/catalogue";
import { CATEGORY_LABEL } from "@/lib/category";
import { getVideo } from "@/lib/data";
import { environmentLabel, shownPlace, verificationBadge } from "@/lib/format";
import { placementPoints } from "@/lib/points";
import { worldBoardHref } from "@/lib/board-link";
import { athleteAccess, openGraphForPrivate, pageRobots } from "@/lib/minor-privacy";
import { prisma } from "@/lib/db";
import { submissionStatus } from "@/lib/submission-check";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const entry = await prisma.entry.findUnique({
    where: { id },
    select: {
      athlete: {
        select: { birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
      },
    },
  });
  const access = entry
    ? athleteAccess({
        birthDate: entry.athlete.birthDate,
        accountStatus: entry.athlete.user.accountStatus,
        signedUpMinor: entry.athlete.user.signedUpMinor,
        publicOptIn: entry.athlete.user.publicOptIn,
      })
    : null;
  const graph = openGraphForPrivate();
  if (!access?.noindex) return { title: "Watch", robots: pageRobots(false) };
  return {
    title: "Ranked privately",
    robots: pageRobots(true),
    openGraph: {
      title: "Global Surf Rankings",
      description: "This result is ranked privately.",
      images: graph.images,
    },
  };
}

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const video = await getVideo(id);
  if (!video) notFound();
  const account = await prisma.user.findUnique({
    where: { id: video.athlete.userId },
    select: { accountStatus: true, signedUpMinor: true, publicOptIn: true },
  });
  const access = athleteAccess({
    birthDate: video.athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });
  if (!access.publicVideo) notFound();
  const session = await auth();
  const status = submissionStatus(video);
  const showNote = status.label === "Pending review" || session?.user?.id === video.athlete.userId || session?.user?.role === "ADMIN";
  const field = await prisma.entry.count({
    where: {
      status: "PLACED",
      themeId: video.themeId,
      category: video.category,
      sex: video.sex,
      isoYear: video.isoYear,
      isoWeek: video.isoWeek,
      seasonId: video.seasonId,
    },
  });
  const placePoints = video.placement ? placementPoints(video.placement.place, field) : 0;
  const placeLabel = shownPlace({ place: video.placement?.place ?? null, points: placePoints });
  const titleName = themeBySlug(video.theme.slug)?.name ?? video.theme.name;
  const title = `${video.athlete.displayName} · ${titleName}`;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/videos" className="hover:text-ocean">
          Videos
        </Link>
      </p>
      <p className="mt-2 text-xs uppercase tracking-[0.18em] text-ink/50">Athlete</p>
      <h1 className="mt-1 font-serif text-4xl md:text-5xl">{video.athlete.displayName}</h1>
      <p className="mt-3 text-xs uppercase tracking-[0.18em] text-ink/50">Title</p>
      <p className="mt-1 text-lg text-ink/80">
        {titleName} · {CATEGORY_LABEL[video.category]} · {environmentLabel(video.environment)}
        {placeLabel === "Awaiting verdict" ? " · waiting for a place" : ` · ${placeLabel}`}
        {video.spot ? ` · ${video.spot}` : ""}
      </p>
      {showNote ? (
        <p className="mt-4 border border-line bg-white px-3 py-2 text-sm">
          <span className="uppercase tracking-wider text-ink/60">{status.label}</span>
          {status.note ? <span className="mt-1 block text-ink/75">{status.note}</span> : null}
        </p>
      ) : null}
      <div className="mt-6 border border-line">
        <WavePlayer url={video.videoUrl} title={title} />
      </div>
      <p className="mt-4 text-sm text-ink/70">
        <Link href={`/athlete/${video.athlete.slug}`} className="text-ocean">
          {video.athlete.displayName}
        </Link>
        {verificationBadge({ tier: video.athlete.verification, verifiedAt: video.athlete.verifiedAt }) ? (
          <>
            <span className="mx-2 text-ink/40">·</span>
            {verificationBadge({ tier: video.athlete.verification, verifiedAt: video.athlete.verifiedAt })}
            <span className="mx-2 text-ink/40">·</span>
          </>
        ) : (
          <span className="mx-2 text-ink/40">·</span>
        )}
        <Link href={worldBoardHref(video.theme.slug, video.category, video.sex)} className="text-ocean">
          World board
        </Link>
      </p>
      {video.placement && placeLabel !== "Awaiting verdict" ? (
        <>
          <p className="mt-4">
            <Link href={`/videos/${video.id}/share`} className="text-ocean">
              Instagram story card
            </Link>
            <span className="mx-2 text-ink/40">·</span>
            <Link href={`/videos/${video.id}/receipt`} className="text-ocean">
              Verdict receipt
            </Link>
          </p>
        </>
      ) : null}
      <div className="mt-8 max-w-xl">
        {session?.user ? (
          <FlagWave entryId={video.id} />
        ) : (
          <p className="text-sm text-ink/70">
            <Link href="/sign-in" className="text-ocean">
              Sign in
            </Link>{" "}
            to report a wave that was already posted.
          </p>
        )}
      </div>
    </div>
  );
}
