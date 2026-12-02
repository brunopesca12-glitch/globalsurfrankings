import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORY_LABEL } from "@/lib/category";
import { THEMES, themeBySlug } from "@/lib/catalogue";
import { listVideos } from "@/lib/data";
import { environmentLabel, publishedWavePoints, shownPlace } from "@/lib/format";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Videos" };

const PAGE_SIZE = 24;

export default async function VideosPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; page?: string }>;
}) {
  const query = await searchParams;
  const videos = await listVideos();
  const themes = THEMES.map((theme) => [theme.slug, theme.name] as const);
  const selected = themes.some(([slug]) => slug === query.theme) ? query.theme : undefined;
  const visible = selected ? videos.filter((video) => video.theme.slug === selected) : videos;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const requested = Number(query.page);
  const current = Number.isInteger(requested) && requested > 0 ? Math.min(requested, pages) : 1;
  const slice = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const themeQuery = selected ? `&theme=${selected}` : "";
  const locale = await getLocale();
  const t = copy(locale);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 md:px-10">
      <h1 className="font-serif text-[40px] leading-none md:text-[64px]">{t.videosTitle}</h1>
      <p className="mt-4 max-w-2xl text-[#59636a]">{t.videosLede}</p>
      <div className="mt-6 flex gap-2 overflow-x-auto text-sm">
        <Link href="/videos" className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 ${selected ? "border-[#d9dde0] bg-white text-[#59636a]" : "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]"}`}>
          {t.all}
        </Link>
        {themes.map(([slug, name]) => (
          <Link
            key={slug}
            href={`/videos?theme=${slug}`}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 ${selected === slug ? "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]" : "border-[#d9dde0] bg-white text-[#59636a]"}`}
          >
            {locale === "pt" ? (THEMES.find((theme) => theme.slug === slug)?.namePt ?? name) : name}
          </Link>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="mt-10 rounded-[10px] border border-[#d9dde0] bg-white px-4 py-8 text-[#59636a]">
          {t.noWaves}
        </p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {slice.map((video) => (
            <li key={video.id}>
              <Link href={`/videos/${video.id}`} className="block overflow-hidden rounded-xl border border-[#d9dde0] bg-white">
                <div className="relative flex aspect-video items-center justify-center bg-[#0b0d0e] text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#c8ff3d] text-[#0b0d0e]">
                    ▶
                  </span>
                  {publishedWavePoints(video) > 0 ? (
                    <span className="absolute left-3 top-3 rounded bg-white px-2 py-0.5 text-xs uppercase tracking-wider text-[#3f6b00]">
                      {shownPlace({ place: video.placement?.place ?? null, points: publishedWavePoints(video) })}
                    </span>
                  ) : null}
                </div>
                <div className="px-3 py-3">
                  <p className="font-serif text-xl leading-tight">{video.athlete.displayName}</p>
                  <p className="mt-1 text-sm text-[#59636a]">
                    {(locale === "pt" ? themeBySlug(video.theme.slug)?.namePt : themeBySlug(video.theme.slug)?.name) ?? video.theme.name} · {CATEGORY_LABEL[video.category]} ·{" "}
                    {environmentLabel(video.environment)}
                  </p>
                  {video.spot ? <p className="mt-1 text-xs uppercase tracking-wider text-ink/50">{video.spot}</p> : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 ? (
        <nav className="mt-8 flex items-center justify-between text-sm">
          {current > 1 ? (
            <Link href={`/videos?page=${current - 1}${themeQuery}`} className="text-ocean">
              {t.previous}
            </Link>
          ) : (
            <span />
          )}
          <p className="text-ink/60">
            {t.pageOf} {current} / {pages}
          </p>
          {current < pages ? (
            <Link href={`/videos?page=${current + 1}${themeQuery}`} className="text-ocean">
              {t.next}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
