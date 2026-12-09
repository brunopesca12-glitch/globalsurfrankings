import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { themeBySlug, THEMES } from "@/lib/catalogue";
import { demoClipFor, isUnplayableHost } from "@/lib/demo-clips";
import { prisma } from "@/lib/db";
import { envelopeCopy, envelopeDownloadName, envelopedMediaHref, isEnvelopedPath, publicPlayback } from "@/lib/envelope";
import { Icon, PlayGlyph } from "@/components/icons";
import { BoardName } from "@/components/BoardName";
import { LineupActions } from "@/components/LineupActions";
import { WaveClip } from "@/components/WaveClip";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { ExampleNote, EXAMPLE_STILLS, FilterChip, illustrativeLabel, ViewSwitch } from "@/components/light-ui";
import { loadHeldSubmissionIds } from "@/lib/entry-hold";
import { athleteAccess } from "@/lib/minor-privacy";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { submissionWeek } from "@/lib/iso-week";
import { playbackFor } from "@/lib/playback";
import { editionLine } from "@/lib/panel";
import { shownEdition } from "@/lib/edition-label";
import { mondayCountdown } from "@/lib/season-clock";

function playableSrc(url: string): string | null {
  if (isUnplayableHost(url)) return `/demo-waves/${demoClipFor(url)}`;
  const playback = playbackFor(url);
  return playback.kind === "file" ? url : null;
}

export const metadata: Metadata = { title: "The Lineup" };

export default async function LineupPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; tab?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  const t = copy(locale);
  const query = await searchParams;
  const userId = session?.user?.id ?? null;
  const week = submissionWeek(new Date());
  const follows = userId
    ? await prisma.follow.findMany({ where: { followerId: userId }, select: { athleteId: true } })
    : [];
  const friendIds = follows.map((row) => row.athleteId);
  const followingTab = query.tab === "following";
  const themeSlug = THEMES.some((item) => item.slug === query.theme) ? query.theme : undefined;

  const [placed, locked, mine, viewer] = await Promise.all([
    prisma.entry.findMany({
      where: { status: "PLACED", placement: { isNot: null }, athlete: { user: { accountStatus: "ACTIVE" } } },
      include: {
        athlete: { include: { user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } } },
        theme: true,
        placement: true,
        media: { select: { envelopedPath: true } },
        _count: { select: { shakas: true } },
        shakas: { where: { userId: userId ?? "__none__" }, select: { id: true } },
      },
      orderBy: { placement: { createdAt: "desc" } },
      take: 30,
    }),
    friendIds.length
      ? prisma.entry.findMany({
          where: {
            athleteId: { in: friendIds },
            status: "SUBMITTED",
            isoYear: week.isoYear,
            isoWeek: week.isoWeek,
          },
          include: { athlete: true, theme: true },
          orderBy: { createdAt: "desc" },
          take: 12,
        })
      : Promise.resolve([]),
    userId ? prisma.athlete.findUnique({ where: { userId }, select: { id: true } }) : null,
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: {
            accountStatus: true,
            birthDate: true,
            signedUpMinor: true,
            publicOptIn: true,
            athlete: { select: { birthDate: true } },
          },
        })
      : null,
  ]);
  const held = await loadHeldSubmissionIds(
    prisma,
    locked.map((entry) => entry.athlete.userId),
  );
  const waiting = locked.filter((entry) => !held.has(entry.id));
  const viewerAccess = viewer
    ? athleteAccess({
        birthDate: viewer.athlete?.birthDate ?? viewer.birthDate,
        accountStatus: viewer.accountStatus,
        signedUpMinor: viewer.signedUpMinor,
        publicOptIn: viewer.publicOptIn,
      })
    : null;
  const followed = new Set(friendIds);
  const visiblePlaced = placed.filter((entry) => {
    if (themeSlug && entry.theme.slug !== themeSlug) return false;
    if (followingTab && !followed.has(entry.athlete.id)) return false;
    return true;
  });
  const visibleWaiting = waiting.filter((entry) => !themeSlug || entry.theme.slug === themeSlug);
  const emptyFeed = placed.length === 0 && waiting.length === 0;
  const showExample = emptyFeed && !followingTab;
  const title = locale === "en" ? "Waves" : t.submissions;

  function themeHref(slug?: string) {
    const params = new URLSearchParams();
    if (followingTab) params.set("tab", "following");
    if (slug) params.set("theme", slug);
    const search = params.toString();
    return search ? `/lineup?${search}` : "/lineup";
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-6 md:px-10 md:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{title}</h1>
        <ViewSwitch locale={locale} active={followingTab ? "following" : "waves"} />
      </div>
      <div className="flex gap-2 overflow-x-auto">
        <FilterChip href={themeHref()} on={!themeSlug}>
          {t.all}
        </FilterChip>
        {THEMES.map((item) => (
          <FilterChip key={item.slug} href={themeHref(item.slug)} on={themeSlug === item.slug}>
            {locale === "pt" ? item.namePt : item.name}
          </FilterChip>
        ))}
      </div>
      {showExample ? <ExampleNote locale={locale} /> : null}
      {followingTab && !userId ? (
        <p className="text-sm text-[#59636a]">
          <Link href={keepPtPath("/sign-in", locale)} className="font-semibold text-[#3f6b00]">
            {locale === "en" ? "Log in" : t.signIn}
          </Link>
        </p>
      ) : null}
      {visibleWaiting.length > 0 ? (
        <ul className="space-y-3">
          {visibleWaiting.map((entry) => {
            const name = (locale === "pt" ? themeBySlug(entry.theme.slug)?.namePt : themeBySlug(entry.theme.slug)?.name) ?? entry.theme.name;
            return (
              <li key={entry.id} className="rounded-[10px] border border-[#d9dde0] bg-white p-4">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#59636a]">{t.unlocksMonday}</p>
                <h2 className="mt-2 font-serif text-2xl">{entry.athlete.displayName}</h2>
                <p className="mt-1 text-sm text-[#59636a]">{name}</p>
                <p className="mt-2 text-sm text-[#59636a]">
                  {mondayCountdown(new Date(), locale)} {t.clipHidden}
                </p>
              </li>
            );
          })}
        </ul>
      ) : null}
      {showExample ? (
        <div className="grid gap-6 md:grid-cols-3 md:gap-x-7 md:gap-y-10">
          {EXAMPLE_STILLS.map((src) => (
            <article key={src}>
              <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0b0d0e]">
                <Image src={src} alt="" fill className="object-cover" sizes="(min-width: 768px) 400px, 100vw" />
                <span className="absolute right-3 top-3 rounded bg-black/55 px-2 py-1 text-[11px] text-white">{illustrativeLabel(locale)}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c8ff3d] text-[#0b0d0e]">
                  <Icon name="user" className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-xl leading-tight">{t.surferExample}</span>
                  <span className="text-[13px] text-[#59636a]">
                    {locale === "pt" ? "Melhor Tubo" : "Best Tube"} · {shownEdition("Men's Open", locale)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#0b0d0e]" aria-hidden="true">
                  <Icon name="heart" className="h-5 w-5" />
                  <span className="font-medium tabular-nums">—</span>
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {!showExample && visiblePlaced.length === 0 && visibleWaiting.length === 0 ? (
        <p className="rounded-[10px] border border-[#d9dde0] bg-white px-4 py-8 text-[#59636a]">{t.noWaves}</p>
      ) : null}
      {visiblePlaced.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 md:gap-x-7 md:gap-y-10">
          {visiblePlaced.map((entry) => {
            const theme = themeBySlug(entry.theme.slug);
            const modality = (locale === "pt" ? theme?.namePt : theme?.name) ?? entry.theme.name;
            const division = shownEdition(editionLine(entry.category, entry.sex), locale);
            const access = athleteAccess({
              birthDate: entry.athlete.birthDate,
              accountStatus: entry.athlete.user.accountStatus,
              signedUpMinor: entry.athlete.user.signedUpMinor,
              publicOptIn: entry.athlete.user.publicOptIn,
            });
            const enveloped = access.publicVideo && isEnvelopedPath(entry.media?.envelopedPath);
            const originalSrc = access.publicVideo ? playableSrc(entry.videoUrl) : null;
            const playback = publicPlayback(entry.id, Boolean(enveloped), originalSrc);
            const src = playback.src;
            return (
              <article key={entry.id}>
                {access.publicVideo ? (
                  <div className="md:relative">
                  <Link href={`/videos/${entry.id}`} className={`relative block aspect-video overflow-hidden rounded-xl bg-[#0b0d0e]`}>
                    {src ? (
                      <WaveClip
                        className="h-full w-full object-cover"
                        src={src}
                        preload="metadata"
                        surfPoster={playback.posterFrame}
                      />
                    ) : null}
                    <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#c8ff3d] text-[#0b0d0e]">
                      <PlayGlyph className="h-5 w-5" />
                    </span>
                  </Link>
                  {playback.enveloped ? <EnvelopeDownload entryId={entry.id} slug={entry.athlete.slug} locale={locale} /> : null}
                  </div>
                ) : (
                  <div className="relative flex aspect-video items-end rounded-xl bg-[#d9dde0] p-3 text-sm text-[#59636a]">{t.noPublicVideo}</div>
                )}
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c8ff3d] text-[#0b0d0e]">
                    <Icon name="user" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-xl leading-tight">
                      <BoardName name={entry.athlete.displayName} slug={entry.athlete.slug} publicProfile={access.publicProfile} />
                    </span>
                    <span className="text-[13px] text-[#59636a]">
                      {modality} · {division}
                      {enveloped ? (
                        <>
                          {" · "}
                          <a
                            href={envelopedMediaHref(entry.id, true)}
                            download={envelopeDownloadName(entry.athlete.slug, entry.id)}
                            className="text-ocean underline"
                            data-testid="lineup-download"
                          >
                            {envelopeCopy(locale).download}
                          </a>
                        </>
                      ) : null}
                    </span>
                  </span>
                </div>
                <div className="mt-3">
                  <LineupActions
                    entryId={entry.id}
                    athleteId={entry.athlete.id}
                    shakaOn={entry.shakas.length > 0}
                    shakaCount={entry._count.shakas}
                    following={followed.has(entry.athlete.id)}
                    self={mine?.id === entry.athlete.id}
                    signedIn={userId != null}
                    locale={locale}
                    allowFollow={Boolean(viewerAccess?.follow && access.follow)}
                    shareHref=""
                  />
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
