import { DraftTag } from "@/components/DraftTag";
import { JudgingShowcase } from "@/components/JudgingShowcase";
import { HOME_VIDEOS, SPONSORSHIP_VIDEO_TITLE, YouTubeEmbed } from "@/components/YouTubeEmbed";
import type { Locale } from "@/lib/locale-path";

/** Copy drafts for the home showcase (Bruno 08/12 22:53, 09/12 10:04, 10:05). Marked RASCUNHO on screen. */
export const HOME_SHOWCASE_COPY = {
  en: {
    title: "From your wave to the ranking",
    lead: "Film it, submit it, a judge places it in their stockpile, and the ranking moves.",
    howItWorks: "How GSR works",
    howJudging: "How judging works",
    kicker: "How it works",
  },
  pt: {
    title: "Da sua onda ao ranking",
    lead: "Filme, envie, um juiz coloca a onda no stockpile dele, e o ranking anda.",
    howItWorks: "Como a GSR funciona",
    howJudging: "Como funciona o julgamento",
    kicker: "Como funciona",
  },
} as const;

/**
 * Home demo area. Replaces "Place a wave in the list" (22:53). Order: the judging showcase (the
 * didactic piece, 10:04), the long "how it works" video (10:05), then Caio's judging video (22:53).
 * Both videos are the unlisted YouTube embeds of the order of 12/12 (item 4); they replace the reserved spaces.
 * Item 14 (Bruno 15/12 14:58): the two videos stay and a third slot carries the sponsorship video
 * (Bruno 16/12 14:24, "How Sponsorship Works").
 * Bruno 09/12 10:19: the whole region sits on the green bg-ocean block with white text and a small
 * text-sand kicker, like the opening of How It Works. Visual only.
 */
/** The approved sponsorship video, same embed as the other home videos. */
export function SponsorVideoSlot({
  testId,
  tone = "dark",
  locale = "en",
}: {
  testId: string;
  tone?: "dark" | "light";
  locale?: Locale;
}) {
  const title = locale === "pt" ? "Como funciona o patrocínio" : SPONSORSHIP_VIDEO_TITLE;
  return (
    <YouTubeEmbed
      testId={testId}
      id={HOME_VIDEOS.howSponsorship}
      title={title}
      captionClass={tone === "light" ? "text-[#59636a]" : "text-paper/85"}
    />
  );
}

export function HomeShowcase({ locale }: { locale: Locale }) {
  const t = HOME_SHOWCASE_COPY[locale];
  return (
    <div data-testid="home-showcase" className="mx-auto max-w-[1320px] space-y-8 px-4 py-10 md:px-10 md:py-14">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr] md:gap-12">
        <div>
          <p data-testid="home-showcase-kicker" className="text-xs uppercase tracking-[0.28em] text-sand">
            {t.kicker}
          </p>
          <DraftTag locale={locale} className="mt-3" />
          <h2 className="mt-3 font-serif text-[34px] leading-tight md:text-[48px]">{t.title}</h2>
          <p className="mt-3 max-w-md text-[16px] leading-snug text-paper/85">{t.lead}</p>
        </div>
        <JudgingShowcase locale={locale} tone="dark" />
      </div>
      <div data-testid="home-videos" className="grid gap-6 md:grid-cols-3">
        <YouTubeEmbed testId="home-video-how-it-works" id={HOME_VIDEOS.howItWorks} title={t.howItWorks} />
        <YouTubeEmbed testId="home-video-how-judging" id={HOME_VIDEOS.howJudging} title={t.howJudging} />
        <SponsorVideoSlot testId="home-video-sponsor" locale={locale} />
      </div>
    </div>
  );
}
