import Link from "next/link";
import { EnvelopedVideo, SHOWCASE_ENVELOPE_SRC } from "@/components/desktop/EnvelopedVideo";
import { HOME_VIDEOS, SPONSORSHIP_VIDEO_TITLE, YouTubeEmbed } from "@/components/YouTubeEmbed";
import { COMPETITOR_RAIL_BPS, JUDGE_RAIL_BPS, PLATFORM_RAIL_BPS, SURFER_RAIL_BPS } from "@/lib/constitution";
import { seasonMondayCount } from "@/lib/desktop-leaderboard";
import { PUBLIC_LOG_CARD_EN, PUBLIC_LOG_CARD_PT } from "@/lib/desktop-ux";
import type { FoundingPresenter } from "@/lib/founding-presenter";
import { WHAT_IS_GSR, WHAT_IS_GSR_PT } from "@/lib/home-copy";
import type { Locale } from "@/lib/locale-path";
import { weekSeasonLine } from "@/lib/nomenclature";
import { SEASON_ONE } from "@/lib/seasons";

const pct = (bps: number) => `${bps / 100}%`;

function presenterLine(presenter: FoundingPresenter | null, locale: Locale): string | null {
  if (!presenter) return null;
  return locale === "pt"
    ? `Global Surf Rankings apresentado por ${presenter.name}`
    : `Global Surf Rankings presented by ${presenter.name}`;
}

export function LeaguePortal({
  locale,
  presenter,
  signedIn,
}: {
  locale: Locale;
  presenter: FoundingPresenter | null;
  signedIn: boolean;
}) {
  const pt = locale === "pt";
  const weeks = seasonMondayCount();
  const mention = presenterLine(presenter, locale);
  const board = pt ? "/pt" : "/";
  const submit = signedIn ? (pt ? "/pt/enter" : "/enter") : pt ? "/pt/judge?intent=submit" : "/judge?intent=submit";
  const judges = pt ? "/pt/judges" : "/judges";
  const how = pt ? "/pt/how-it-works" : "/how-it-works";
  const rules = pt ? "/pt/rules" : "/rules";

  return (
    <div data-testid="league-portal">
      <section data-testid="portal-hero" className="mx-auto grid min-h-[820px] max-w-[1440px] items-center gap-10 px-5 py-12 md:min-h-[860px] md:grid-cols-2 md:px-20 md:py-16">
        <div>
          <h1 data-testid="portal-title" className="font-serif text-[40px] leading-[0.95] md:text-[62px]">
            {pt
              ? "Onda a onda, semana a semana. O mundo do surfe, se ranqueando."
              : "Wave by wave, week by week. The world of surfing, ranking itself."}
          </h1>
          <p className="mt-6 max-w-xl text-[18px] leading-snug text-[#59636a]">
            {pt ? WHAT_IS_GSR_PT : WHAT_IS_GSR.body}{" "}
            {pt ? "Surfistas julgam surfistas." : "Surfers judge surfers."}
          </p>
          {mention ? (
            <p data-testid="portal-presenter" className="mt-4 text-[16px] text-[#0b0d0e]">
              {mention}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={submit}
              data-testid="portal-submit"
              className="inline-flex min-h-14 items-center rounded-lg bg-[#c8ff3d] px-8 text-[18px] font-bold text-[#0b0d0e]"
            >
              {pt ? "Enviar sua onda" : "Submit your wave"}
            </Link>
            <Link href={board} data-testid="portal-leaderboard" className="text-[18px] font-semibold text-[#3f6b00]">
              {pt ? "Ver o ranking →" : "See the leaderboard →"}
            </Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-[14px] bg-[#0b0d0e]" data-testid="portal-hero-video">
          <EnvelopedVideo src={SHOWCASE_ENVELOPE_SRC} testId="portal-hero-player" />
        </div>
      </section>

      <section data-testid="waves-of-the-week" className="bg-[#f4f6f6]">
        <div className="mx-auto min-h-[720px] max-w-[1440px] px-5 py-16 md:px-20 md:py-20">
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Ondas da semana" : "Waves of the Week"}</h2>
          <div className="mt-8 grid items-center gap-4 md:grid-cols-[1fr_1.4fr_1fr]">
            <article data-testid="week-cover" className="relative flex aspect-video flex-col items-center justify-center rounded-[14px] bg-[#0b2e4f] px-4 text-center text-[#f5f1e8]">
              <span className="absolute right-3 top-3 font-serif text-[12px]">GSR</span>
              <p className="font-serif text-[22px] leading-tight md:text-[26px]">{pt ? "Onda da piscina" : "Wave Pool Ride"}</p>
              <p className="font-serif text-[16px] leading-tight opacity-90">{pt ? "da semana" : "of the Week"}</p>
              <p className="mt-3 text-[13px] uppercase tracking-[0.16em] opacity-80">{weekSeasonLine(1, SEASON_ONE.vintage)}</p>
            </article>
            <div className="overflow-hidden rounded-[14px] bg-[#0b0d0e]" data-testid="portal-week-video">
              <EnvelopedVideo src={SHOWCASE_ENVELOPE_SRC} testId="portal-week-player" />
            </div>
            <article data-testid="week-back-cover" className="relative flex aspect-video flex-col items-center justify-center gap-1 rounded-[14px] bg-[#0b2e4f] px-4 text-center text-[#f5f1e8]">
              <p className="font-serif text-[22px] leading-tight md:text-[26px]">Global Surf Rankings</p>
              {mention ? <p data-testid="portal-back-presenter" className="text-[13px] tracking-[0.08em] text-[#f5f1e8]">{mention}</p> : null}
              <p className="mt-1 text-[14px]">{pt ? "A melhor onda vence." : "The best surfer wins."}</p>
              <p className="text-[13px] opacity-80">gsr.surf</p>
            </article>
          </div>
        </div>
      </section>

      <section data-testid="portal-how" className="mx-auto min-h-[520px] max-w-[1440px] px-5 py-16 md:px-20 md:py-24">
        <h2 className="font-serif text-[36px] leading-none">{pt ? "Como funciona" : "How it works"}</h2>
        <ol className="mt-6 max-w-3xl list-decimal space-y-4 pl-5 text-[18px] leading-snug text-[#0b0d0e]">
          <li>{pt ? "Você envia uma onda. Uma por modalidade, por semana." : "You submit a wave. One per modality, each week."}</li>
          <li>{pt ? "Cada juiz insere uma onda nova na própria lista." : "Each judge inserts one new wave into their own list."}</li>
          <li>{pt ? "Toda segunda às 12:00 UTC−03, o ranking é publicado." : "Every Monday at 12:00 UTC−03, the board is published."}</li>
          <li>{pt ? "As dez melhores semanas de cada modalidade fazem a temporada." : "Your ten best weeks in each modality make the season."}</li>
        </ol>
        <p className="mt-6">
          <Link href={how} className="text-[18px] font-semibold text-[#3f6b00]">
            {pt ? "Como funciona →" : "How it works →"}
          </Link>
        </p>
      </section>

      <section data-testid="portal-judges" className="bg-[#f4f6f6]">
        <div className="mx-auto min-h-[420px] max-w-[1440px] px-5 py-16 md:px-20 md:py-24">
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Quem julga" : "Who judges"}</h2>
          <p className="mt-6 max-w-3xl text-[18px] leading-snug">
            {pt ? "Surfistas julgam surfistas. O juiz não vê o nome e não julga a própria onda." : "Surfers judge surfers. A judge does not see the name and does not judge their own wave."}
          </p>
          <p className="mt-4 max-w-3xl text-[18px] leading-snug text-[#59636a]" data-testid="portal-public-log">
            {pt ? PUBLIC_LOG_CARD_PT : PUBLIC_LOG_CARD_EN}
          </p>
          <p className="mt-6 flex flex-wrap gap-4 text-[18px]">
            <Link href={judges} className="font-semibold text-[#3f6b00]">
              {pt ? "Juízes →" : "Judges →"}
            </Link>
            <Link href={rules} className="font-semibold text-[#3f6b00]">
              {pt ? "Regras →" : "Rules →"}
            </Link>
          </p>
        </div>
      </section>

      <section data-testid="portal-weeks" className="mx-auto min-h-[420px] max-w-[1440px] px-5 py-16 md:px-20 md:py-24">
        <h2 className="font-serif text-[36px] leading-none">
          {pt ? `As ${weeks} semanas` : `The ${weeks} weeks`}
        </h2>
        <p className="mt-6 max-w-3xl text-[18px] leading-snug">
          {pt
            ? `A Season One tem ${weeks} segundas, de ${SEASON_ONE.startsOn} a ${SEASON_ONE.endsOn}. O ranking sai toda segunda às 12:00 UTC−03.`
            : `Season One has ${weeks} Mondays, from ${SEASON_ONE.startsOn} to ${SEASON_ONE.endsOn}. The board drops every Monday at 12:00 UTC−03.`}
        </p>
      </section>

      <section data-testid="portal-nothing" className="bg-ocean text-paper">
        <div className="mx-auto min-h-[480px] max-w-[1440px] px-5 py-16 md:px-20 md:py-24">
          <h2 className="font-serif text-[36px] leading-none">{pt ? "Nada para acreditar" : "Nothing to believe"}</h2>
          <p className="mt-6 max-w-3xl text-[20px] leading-snug">
            {pct(SURFER_RAIL_BPS)}
            {pt
              ? ` de toda receita volta para a comunidade: ${pct(COMPETITOR_RAIL_BPS)} para quem compete e ${pct(JUDGE_RAIL_BPS)} para o fundo dos juízes. A casa fica com ${pct(PLATFORM_RAIL_BPS)}.`
              : ` of every revenue goes back to the community: ${pct(COMPETITOR_RAIL_BPS)} to the surfers who compete and ${pct(JUDGE_RAIL_BPS)} to the judges' fund. The house keeps ${pct(PLATFORM_RAIL_BPS)}.`}
          </p>
          <p className="mt-6">
            <Link href={pt ? "/pt/constitution" : "/constitution"} className="text-[18px] font-semibold text-[#c8ff3d]">
              {pt ? "Constituição →" : "Constitution →"}
            </Link>
          </p>
        </div>
      </section>

      <section data-testid="portal-videos" className="mx-auto max-w-[1440px] px-5 py-16 md:px-20 md:py-24">
        <h2 className="font-serif text-[36px] leading-none">{pt ? "Os três vídeos" : "Three videos"}</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <YouTubeEmbed testId="portal-video-how" id={HOME_VIDEOS.howItWorks} title={pt ? "Como a GSR funciona" : "How GSR works"} captionClass="text-[#59636a]" />
          <YouTubeEmbed testId="portal-video-judging" id={HOME_VIDEOS.howJudging} title={pt ? "Como funciona o julgamento" : "How judging works"} captionClass="text-[#59636a]" />
          <YouTubeEmbed testId="portal-video-sponsor" id={HOME_VIDEOS.howSponsorship} title={pt ? "Como funciona o patrocínio" : SPONSORSHIP_VIDEO_TITLE} captionClass="text-[#59636a]" />
        </div>
      </section>
    </div>
  );
}
