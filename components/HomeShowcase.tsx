import { DraftTag } from "@/components/DraftTag";
import { JudgingShowcase } from "@/components/JudgingShowcase";
import { HOME_VIDEOS, YouTubeEmbed } from "@/components/YouTubeEmbed";
import type { Locale } from "@/lib/locale-path";

/** Copy drafts for the home showcase (Bruno 08/12 22:53, 09/12 10:04, 10:05). Marked RASCUNHO on screen. */
export const HOME_SHOWCASE_COPY = {
  en: {
    title: "From your wave to the ranking",
    lead: "Film it, submit it, a judge places it in their stockpile, and the ranking moves.",
    howItWorks: "How GSR works",
    howJudging: "How judging works",
    soon: "Video coming soon",
    sponsorSlot: "Sponsor video",
    sponsorSlotNote: "Space reserved for the sponsor video",
    kicker: "How it works",
  },
  pt: {
    title: "Da sua onda ao ranking",
    lead: "Filme, envie, um juiz coloca a onda no stockpile dele, e o ranking anda.",
    howItWorks: "Como a GSR funciona",
    howJudging: "Como funciona o julgamento",
    soon: "Vídeo em breve",
    sponsorSlot: "Vídeo de patrocinador",
    sponsorSlotNote: "Espaço reservado para o vídeo de patrocinador",
    kicker: "Como funciona",
  },
} as const;

/**
 * Home demo area. Replaces "Place a wave in the list" (22:53). Order: the judging showcase (the
 * didactic piece, 10:04), the long "how it works" video (10:05), then Caio's judging video (22:53).
 * Both videos are the unlisted YouTube embeds of the order of 12/12 (item 4); they replace the reserved spaces.
 * Item 14 (Bruno 15/12 14:58): the two videos stay and a third space is reserved for the sponsor video,
 * with a placeholder until Bruno delivers it.
 * Bruno 09/12 10:19: the whole region sits on the green bg-ocean block with white text and a small
 * text-sand kicker, like the opening of How It Works. Visual only.
 */
/**
 * Reserved third video space (item 14, Bruno 15/12 14:58). No video yet: a quiet placeholder, marked RASCUNHO.
 */
export function SponsorVideoSlot({
  title,
  note,
  testId,
  tone = "dark",
}: {
  title: string;
  note: string;
  testId: string;
  /** "dark" on the green home block, "light" on white pages such as Sponsors. */
  tone?: "dark" | "light";
}) {
  return (
    <figure data-testid={testId} data-video-slot="placeholder" className="min-w-0">
      <div
        className={
          "relative flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed p-4 text-center " +
          (tone === "dark" ? "border-paper/40 bg-paper/5" : "border-[#9aa4aa] bg-[#f4f6f6]")
        }
      >
        <DraftTag className="absolute left-3 top-3" />
        <span className={"font-serif text-[22px] leading-tight md:text-[26px] " + (tone === "dark" ? "text-paper/90" : "text-[#0b0d0e]")}>{title}</span>
        <span className={"text-[13px] " + (tone === "dark" ? "text-paper/70" : "text-[#59636a]")}>{note}</span>
      </div>
      <figcaption className={"mt-2 text-[13px] " + (tone === "dark" ? "text-paper/85" : "text-[#59636a]")}>{title}</figcaption>
    </figure>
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
          <DraftTag className="mt-3" />
          <h2 className="mt-3 font-serif text-[34px] leading-tight md:text-[48px]">{t.title}</h2>
          <p className="mt-3 max-w-md text-[16px] leading-snug text-paper/85">{t.lead}</p>
        </div>
        <JudgingShowcase locale={locale} tone="dark" />
      </div>
      <div data-testid="home-videos" className="grid gap-6 md:grid-cols-3">
        <YouTubeEmbed testId="home-video-how-it-works" id={HOME_VIDEOS.howItWorks} title={t.howItWorks} />
        <YouTubeEmbed testId="home-video-how-judging" id={HOME_VIDEOS.howJudging} title={t.howJudging} />
        <SponsorVideoSlot title={t.sponsorSlot} note={t.sponsorSlotNote} testId="home-video-sponsor" />
      </div>
    </div>
  );
}
