import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlagWave } from "@/components/FlagWave";
import { Icon } from "@/components/icons";
import { InstagramShare } from "@/components/InstagramShare";
import { LineupActions } from "@/components/LineupActions";
import { WavePlayer } from "@/components/WavePlayer";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { envelopeCopy, envelopeDownloadName, envelopedMediaHref, isEnvelopedPath, publicPlayback } from "@/lib/envelope";
import { publicOriginalAllowed } from "@/lib/publication-audio";
import { auth } from "@/lib/auth";
import { themeBySlug } from "@/lib/catalogue";
import { CATEGORY_LABEL } from "@/lib/category";
import { getVideo, getWaveForOwner } from "@/lib/data";
import { shownEdition } from "@/lib/edition-label";
import { environmentLabel, publishedWavePoints, shownPlace, verificationBadge } from "@/lib/format";
import { copy } from "@/lib/i18n";
import { judgingHasClosed } from "@/lib/iso-week";
import { appNow } from "@/lib/qa-clock";
import { worldBoardHref } from "@/lib/board-link";
import { getLocale } from "@/lib/locale";
import { keepPtPath, receiptHref } from "@/lib/locale-path";
import { athleteAccess, openGraphForPrivate, ownerMayOpenUnplaced, pageRobots } from "@/lib/minor-privacy";
import { myWaveCopy } from "@/lib/my-wave";
import { prisma } from "@/lib/db";
import { editionLine } from "@/lib/panel";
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
  const [placedVideo, session, locale] = await Promise.all([getVideo(id), auth(), getLocale()]);
  let video = placedVideo;
  let ownerUnplaced = false;
  if (!video) {
    const owned = await getWaveForOwner(id);
    if (
      !owned ||
      !ownerMayOpenUnplaced({
        viewerId: session?.user?.id,
        ownerId: owned.athlete.userId,
        viewerRole: session?.user?.role,
      })
    ) {
      notFound();
    }
    video = owned;
    ownerUnplaced = true;
  }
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
  if (!access.publicVideo && !ownerUnplaced) notFound();
  const t = copy(locale);
  const [shakaCount, mineShaka] = await Promise.all([
    prisma.shaka.count({ where: { entryId: video.id } }),
    session?.user
      ? prisma.shaka.findUnique({
          where: { userId_entryId: { userId: session.user.id, entryId: video.id } },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);
  const status = submissionStatus(video, locale);
  const showNote = video.reviewStatus === "PENDING_REVIEW" || session?.user?.id === video.athlete.userId || session?.user?.role === "ADMIN";
  const points = publishedWavePoints(video);
  const waiting = (video.placement?.place ?? null) == null || points <= 0;
  const placeLabel = shownPlace(
    {
      place: video.placement?.place ?? null,
      points,
    },
    locale,
  );
  const theme = themeBySlug(video.theme.slug);
  const titleName = (locale === "pt" ? theme?.namePt : theme?.name) ?? video.theme.name;
  const title = `${video.athlete.displayName} · ${titleName}`;
  const division = shownEdition(editionLine(video.category, video.sex), locale);
  const shareHref = waiting ? "" : `/waves/${video.id}/share`;
  const enveloped = isEnvelopedPath(video.media?.envelopedPath);
  const owner = session?.user?.id === video.athlete.userId || session?.user?.role === "ADMIN";
  const playback = publicPlayback(
    video.id,
    enveloped,
    video.videoUrl,
    publicOriginalAllowed({ entryId: video.id, createdAt: video.createdAt, enveloped, owner }),
  );

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-10 md:pb-16">
      <Link href="/waves" className="mb-4 inline-flex min-h-11 items-center gap-1 text-[15px] text-[#59636a]">
        <Icon name="chevron" className="h-4 w-4" />
        {t.videos}
      </Link>
      <div className="md:relative">
        <div className={`relative overflow-hidden rounded-[14px]`}>
        <WavePlayer url={playback.src} title={title} surfPoster={playback.posterFrame} />
        </div>
        {playback.enveloped ? <EnvelopeDownload entryId={video.id} slug={video.athlete.slug} locale={locale} /> : null}
      </div>
      <div className="mt-6 flex flex-col gap-5 md:mt-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#c8ff3d] text-[#0b0d0e]">
            <Icon name="user" className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-serif text-[26px] leading-tight">{video.athlete.displayName}</h1>
            <p className="text-sm text-[#59636a]">
              {titleName} · {division}
              {playback.enveloped ? (
                <>
                  {" · "}
                  <a
                    href={envelopedMediaHref(video.id, true)}
                    download={envelopeDownloadName(video.athlete.slug, video.id)}
                    className="text-ocean underline"
                    data-testid="watch-download"
                  >
                    {envelopeCopy(locale).download}
                  </a>
                  {" · "}
                  <InstagramShare
                    href={envelopedMediaHref(video.id, true)}
                    fileName={envelopeDownloadName(video.athlete.slug, video.id)}
                    locale={locale}
                    testId="watch-instagram"
                    variant="link"
                  />
                </>
              ) : ownerUnplaced ? (
                <span data-testid="watch-download-waiting">
                  {" · "}
                  {myWaveCopy(locale).downloadWaiting}
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <LineupActions
          entryId={video.id}
          athleteId={video.athlete.id}
          shakaOn={mineShaka != null}
          shakaCount={shakaCount}
          following={false}
          self={session?.user?.id === video.athlete.userId}
          signedIn={session?.user != null}
          allowFollow={false}
          shareHref={shareHref}
          locale={locale}
          showFollow={false}
          judgeLabel={
            judgingHasClosed(video.isoYear, video.isoWeek, appNow())
              ? undefined
              : locale === "pt"
                ? t.judgeNow
                : "Judge this wave"
          }
        />
      </div>
      <p className="mt-4 text-sm text-[#59636a]">
        {CATEGORY_LABEL[video.category]} · {environmentLabel(video.environment, locale)}
        {waiting ? "" : ` · ${placeLabel}`}
        {video.spot ? ` · ${video.spot}` : ""}
      </p>
      {showNote ? (
        <p className="mt-4 rounded-lg border border-[#d9dde0] bg-white px-3 py-2 text-sm">
          <span className="uppercase tracking-wider text-[#59636a]">{status.label}</span>
          {status.note ? <span className="mt-1 block text-[#0b0d0e]">{status.note}</span> : null}
        </p>
      ) : null}
      <p className="mt-4 text-sm text-[#59636a]">
        <Link href={`/athlete/${video.athlete.slug}`} className="text-ocean">
          {video.athlete.displayName}
        </Link>
        {verificationBadge({ tier: video.athlete.verification, verifiedAt: video.athlete.verifiedAt, locale }) ? (
          <>
            <span className="mx-2 text-ink/40">·</span>
            {verificationBadge({ tier: video.athlete.verification, verifiedAt: video.athlete.verifiedAt, locale })}
            <span className="mx-2 text-ink/40">·</span>
          </>
        ) : (
          <span className="mx-2 text-ink/40">·</span>
        )}
        <Link href={worldBoardHref(video.theme.slug, video.category, video.sex)} className="text-ocean">
          {locale === "pt" ? "Ranking mundial" : "World board"}
        </Link>
      </p>
      {waiting ? null : (
        <p className="mt-4">
          <Link href={`/waves/${video.id}/share`} className="text-ocean">
            {locale === "pt" ? "Cartão de story" : "Instagram story card"}
          </Link>
          <span className="mx-2 text-ink/40">·</span>
          <Link href={receiptHref(video.id, locale)} className="text-ocean">
            {t.receipt}
          </Link>
        </p>
      )}
      <div className="mt-8 max-w-xl">
        {session?.user ? (
          <FlagWave entryId={video.id} locale={locale} />
        ) : (
          <p className="text-sm text-ink/70">
            <Link href={keepPtPath("/sign-in", locale)} className="text-ocean">
              {t.signIn}
            </Link>{" "}
            {locale === "pt" ? "para avisar de uma onda que não é da temporada corrente." : "to report a wave that is not from the current season."}
          </p>
        )}
      </div>
    </div>
  );
}
