import Link from "next/link";
import { EnvelopedVideo, SHOWCASE_ENVELOPE_SRC } from "@/components/desktop/EnvelopedVideo";
import { HOME_VIDEOS, youtubeEmbedSrc } from "@/components/YouTubeEmbed";
import {
  COMPETITOR_RAIL_BPS,
  JUDGE_RAIL_BPS,
  LEGENDS_RAIL_BPS,
  PLATFORM_RAIL_BPS,
  PROFESSIONALS_RAIL_BPS,
  SURFER_RAIL_BPS,
} from "@/lib/constitution";
import type { FoundingPresenter } from "@/lib/founding-presenter";
import { longDatePt } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { weekSeasonLine } from "@/lib/nomenclature";
import { EMPTY_PORTAL_WEEK, portalWeekView, type PortalWeekCounts } from "@/lib/portal-week";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const pct = (bps: number) => bps / 100;

function presenterLine(presenter: FoundingPresenter | null, locale: Locale): string | null {
  if (!presenter) return null;
  return locale === "pt"
    ? `Global Surf Rankings apresentado por ${presenter.name}`
    : `Global Surf Rankings presented by ${presenter.name}`;
}

function hrefFor(path: string, locale: Locale): string {
  if (locale === "pt" && (path === "/judge" || path.startsWith("/judge?"))) return `/pt${path}`;
  return keepPtPath(path, locale);
}

function formatCount(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en-US").format(value);
}

function PortalYouTube({ id, title, testId }: { id: string; title: string; testId: string }) {
  return (
    <div data-testid={testId} data-video-embed="youtube" className="relative aspect-video overflow-hidden rounded-[14px] bg-[#0B0D0E]">
      <iframe
        className="absolute inset-0 h-full w-full"
        src={youtubeEmbedSrc(id)}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );
}

const COPY = {
  en: {
    kicker: "The league",
    title: ["Wave by wave,", "week by week.", "The world of surfing,", "ranking itself."],
    intro: "Every surfer on the planet can enter. Surfers judge surfers. One wave a week, ranked every Monday.",
    submit: "Submit your wave",
    board: "See the leaderboard →",
    heroCaption: "The whole idea, in one video.",
    heroVideo: "How Global Surf Rankings Works",
    season: "Season One",
    weekOf: (week: number, total: number) => `Season One · Week ${week} of ${total}`,
    next: "Next ranking: Monday 12:00 (UTC)",
    first: (date: string) => `First ranking: ${date}, 12:00 (UTC)`,
    closed: "Champions crowned",
    waves: "waves in this week",
    placements: "placements so far",
    judges: "judges this week",
    how: "How it works",
    rules: "The full rules →",
    steps: [
      ["Judge three waves", "Place each new wave in your own list. Better waves on top. No scores."],
      ["Submit one wave", "The raw file, one wave per modality per week. Free."],
      ["Monday, 12:00", "All the lists together make the ranking. Your best 10 weeks count."],
      ["Your wave goes out", "Download it enveloped and post it, carrying the league with it."],
    ],
    wavesTitle: "Waves of the Week",
    seatsLink: "Sponsors & seats →",
    wavesIntro:
      "How every ranked wave goes out, ready to post: a cover, the wave untouched, a back cover. No brand ever touches the surfer's footage.",
    coverLine1: "Pool Frontside Line",
    coverLine2: "of the Week",
    coverLab: "Cover · before the wave",
    waveLab: "The wave · the GSR standard file",
    backTitle: "Global Surf Rankings",
    backLine: "The best wave wins.",
    backLab: "Back cover",
    who: "Who judges",
    whoIntro: "Surfers judge surfers. Five colleges, equal weight.",
    checks: [
      "No judge sees the surfer's name.",
      "No one judges their own ranking.",
      "No ballot is ever a score: each judge places each wave in their own list.",
      "Every judgment is sealed, stamped and open to inspection.",
    ],
    judgingVideo: "How Judging Works",
    colleges: [
      ["Public", "Everyone on the platform.", "Never paid", false],
      ["Ranked", "Every athlete who submitted a wave this season.", "Never paid", false],
      ["Chamber", "The current top 20% of each modality's season table.", "Never paid", false],
      ["Professionals", "Surfers ranked by the WSL, national surfing federations, S League or an equivalent.", "3% of the purse", true],
      ["Legends", "World champions, and the league's own title champions.", "3% of the purse", true],
    ],
    seasonTitle: "Season One · 43 weeks",
    seasonIntro:
      "1 January – 31 October 2027. Week 1 is January 1–8; the first ranking publishes 11 January. Week 43 judging closes 31 October; the final ranking publishes 1 November. Submit by Friday 23:59 UTC, judge by Sunday 23:59 UTC, ranking every Monday at 12:00 UTC. Your best 10 weeks count.",
    calendar: "Calendar →",
    weekStart: "Week 1 · January 1–8",
    weekNow: (week: number) => `Week ${week} · now`,
    weekFirst: (date: string) => `First ranking · ${date}`,
    weekClosed: "Season closed",
    weekEnd: "Week 43 · judging closes 31 October · ranking 1 November",
    nothing: "Nothing to believe. Everything to verify.",
    constitution: "The Constitution",
    constitutionBody: "Every rule of the league, published before any money existed.",
    read: "Read it →",
    log: "Public log",
    logBody: "Every judgment sealed in signed blocks and stamped on a public blockchain. Anyone can recompute the ranking.",
    verify: "Verify it yourself →",
    backCommunity: "back to the community",
    backBody: (surfers: number, judges: number, house: number) =>
      `Of every sponsorship: ${surfers}% to the surfers who compete, ${judges}% to the judges. The house keeps ${house}% and pays every cost from it.`,
    barSurfers: "surfers",
    barJudges: "judges",
    barHouse: "house",
    brands: "For brands",
    brandsIntro:
      "After a wave is ranked, the surfer can download it enveloped and post it on Instagram, carrying the league's presenters with it. Three seats, under a published standard contract.",
    brandVideo: "How Sponsorship Works",
    brandSeats: [
      ["Founding Presenter", "The league's back cover and the leaderboard."],
      ["Modality Presenter", "The cover of one modality, all season."],
      ["Sub-ranking sponsor", "A spot, a crew or a company board."],
    ],
  },
  pt: {
    kicker: "A liga",
    title: ["Onda a onda,", "semana a semana.", "O mundo do surfe,", "se ranqueando."],
    intro: "Todo surfista do planeta pode entrar. Surfistas julgam surfistas. Uma onda por semana, ranqueada toda segunda.",
    submit: "Enviar sua onda",
    board: "Ver o ranking →",
    heroCaption: "A ideia inteira, num vídeo.",
    heroVideo: "Como a Global Surf Rankings funciona",
    season: "Season One",
    weekOf: (week: number, total: number) => `Season One · Semana ${week} de ${total}`,
    next: "Próximo ranking: segunda, 12:00 (UTC)",
    first: (date: string) => `Primeiro ranking: ${date}, 12:00 (UTC)`,
    closed: "Campeões coroados",
    waves: "ondas nesta semana",
    placements: "colocações até agora",
    judges: "juízes nesta semana",
    how: "Como funciona",
    rules: "As regras completas →",
    steps: [
      ["Julgue três ondas", "Coloque cada onda nova na própria lista. As melhores em cima. Sem notas."],
      ["Envie uma onda", "O arquivo original, uma onda por modalidade por semana. De graça."],
      ["Segunda, 12:00", "Todas as listas juntas fazem o ranking. As 10 melhores semanas contam."],
      ["Sua onda sai", "Baixe envelopada e publique, levando a liga junto."],
    ],
    wavesTitle: "Ondas da semana",
    seatsLink: "Patrocinadores e cadeiras →",
    wavesIntro:
      "Como cada onda ranqueada sai, pronta para publicar: uma capa, a onda intocada, uma contracapa. Nenhuma marca toca a filmagem do surfista.",
    coverLine1: "Onda da piscina",
    coverLine2: "da semana",
    coverLab: "Capa · antes da onda",
    waveLab: "A onda · o arquivo padrão da GSR",
    backTitle: "Global Surf Rankings",
    backLine: "A melhor onda vence.",
    backLab: "Contracapa",
    who: "Quem julga",
    whoIntro: "Surfistas julgam surfistas. Cinco colégios, o mesmo peso.",
    checks: [
      "Nenhum juiz vê o nome do surfista.",
      "Ninguém julga o próprio ranking.",
      "Nenhuma cédula é uma nota: cada juiz coloca cada onda na própria lista.",
      "Cada julgamento é selado, datado e aberto à consulta.",
    ],
    judgingVideo: "Como funciona o julgamento",
    colleges: [
      ["Público", "Todo mundo na plataforma.", "Nunca pago", false],
      ["Ranqueados", "Todo atleta que enviou uma onda nesta temporada.", "Nunca pago", false],
      ["Chamber", "Os 20% do topo da tabela de cada modalidade.", "Nunca pago", false],
      ["Profissionais", "Surfistas ranqueados pela WSL, por federações nacionais de surf, pela S League ou por um equivalente.", "3% do fundo", true],
      ["Lendas", "Campeões mundiais e os campeões de título da própria liga.", "3% do fundo", true],
    ],
    seasonTitle: "Season One · 43 semanas",
    seasonIntro:
      "1º de janeiro a 31 de outubro de 2027. Envio até sexta às 23:59, julgamento até domingo às 23:59, ranking toda segunda às 12:00 (UTC). As 10 melhores semanas contam.",
    calendar: "Calendário →",
    weekStart: "Semana 1 · janeiro",
    weekNow: (week: number) => `Semana ${week} · agora`,
    weekFirst: (date: string) => `Primeiro ranking · ${date}`,
    weekClosed: "Temporada encerrada",
    weekEnd: "Semana 43 · 31 de outubro · campeões coroados",
    nothing: "Nada para acreditar. Tudo para verificar.",
    constitution: "A Constituição",
    constitutionBody: "Cada regra da liga, publicada antes de existir dinheiro.",
    read: "Ler →",
    log: "Log público",
    logBody: "Cada julgamento selado em blocos assinados e carimbado numa blockchain pública. Qualquer pessoa pode recalcular o ranking.",
    verify: "Verifique você mesmo →",
    backCommunity: "de volta para a comunidade",
    backBody: (surfers: number, judges: number, house: number) =>
      `De cada patrocínio: ${surfers}% para os surfistas que competem, ${judges}% para os juízes. A casa fica com ${house}% e paga todo custo com isso.`,
    barSurfers: "surfistas",
    barJudges: "juízes",
    barHouse: "casa",
    brands: "Para as marcas",
    brandsIntro:
      "Depois que uma onda é ranqueada, o surfista pode baixá-la envelopada e publicá-la no Instagram, levando os apresentadores da liga. Três cadeiras, sob um contrato padrão publicado.",
    brandVideo: "Como funciona o patrocínio",
    brandSeats: [
      ["Apresentador fundador", "A contracapa da liga e o leaderboard."],
      ["Apresentador da modalidade", "A capa de uma modalidade, a temporada inteira."],
      ["Patrocinador de sub-ranking", "Um pico, uma crew ou um ranking de empresa."],
    ],
  },
} as const;

const LINK = "font-semibold text-[#3D6B00] no-underline";
const LAB = "mt-[10px] text-center text-[13px] text-[#59636A]";

/**
 * Desktop portal v2. Section height comes from the content.
 * Measurements follow the approved reference: 1280 px column, 96 px between sections.
 */
export function LeaguePortal({
  locale,
  presenter,
  signedIn,
  now = new Date(),
  counts = EMPTY_PORTAL_WEEK,
}: {
  locale: Locale;
  presenter: FoundingPresenter | null;
  signedIn: boolean;
  now?: Date;
  counts?: PortalWeekCounts;
}) {
  const pt = locale === "pt";
  const t = COPY[locale];
  const mention = presenterLine(presenter, locale);
  const view = portalWeekView(now, counts);
  const submit = signedIn ? hrefFor("/enter", locale) : hrefFor("/judge?intent=submit", locale);
  const firstDate = pt ? longDatePt(view.firstRankingIso) : longDate(view.firstRankingIso);
  const firstShort = pt ? firstDate.replace(/ de \d{4}$/, "") : firstDate.replace(/ \d{4}$/, "");
  const surfers = pct(COMPETITOR_RAIL_BPS);
  const judgeShare = pct(JUDGE_RAIL_BPS);
  const house = pct(PLATFORM_RAIL_BPS);
  const community = pct(SURFER_RAIL_BPS);
  const paid = `${pct(PROFESSIONALS_RAIL_BPS)}%`;
  const legendsPaid = `${pct(LEGENDS_RAIL_BPS)}%`;

  const middle = view.beforeFirst ? t.weekFirst(firstShort) : view.weekNumber == null ? t.weekClosed : t.weekNow(view.weekNumber);
  const whenLabel = view.beforeFirst || view.weekNumber == null ? t.season : t.weekOf(view.weekNumber, view.weekTotal);
  const whenLine = view.beforeFirst ? t.first(firstDate) : view.weekNumber == null ? t.closed : t.next;

  return (
    <div data-testid="league-portal" data-portal="v2" className="mx-auto max-w-[1280px]">
      <section data-testid="portal-hero" data-block="1" className="grid items-center gap-[56px] pt-[64px]" style={{ gridTemplateColumns: "520px minmax(0, 1fr)" }}>
        <div>
          <div className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[#59636A]">{t.kicker}</div>
          <h1 data-testid="portal-title" className="mt-[10px] font-serif text-[64px] leading-[1.02]">
            {t.title.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <p className={`mt-[22px] text-[20px] text-[#3A444A] ${mention ? "mb-3" : "mb-7"}`}>{t.intro}</p>
          {mention ? (
            <p data-testid="portal-presenter" className="mb-7 text-[16px] text-[#0B0D0E]">
              {mention}
            </p>
          ) : null}
          <div className="flex items-center gap-[18px]">
            <Link href={submit} data-testid="portal-submit" className="inline-block rounded-[10px] bg-[#C8FF3D] px-8 py-4 text-[17px] font-bold text-[#0B0D0E] no-underline">
              {t.submit}
            </Link>
            <Link href={hrefFor("/", locale)} data-testid="portal-leaderboard" className={`text-[16px] ${LINK}`}>
              {t.board}
            </Link>
          </div>
        </div>
        <div>
          <div data-testid="portal-hero-video">
            <PortalYouTube id={HOME_VIDEOS.howItWorks} title={t.heroVideo} testId="portal-video-how" />
          </div>
          <p className="mt-[10px] text-[14px] text-[#59636A]">{t.heroCaption}</p>
        </div>
      </section>

      <section
        data-testid="portal-week-strip"
        data-block="2"
        className="mt-[72px] grid items-center overflow-hidden rounded-[16px] border border-[#E3E6E8] bg-white"
        style={{ gridTemplateColumns: "1.3fr repeat(3, minmax(0, 1fr))" }}
      >
        <div className="px-[30px] py-[26px]">
          <div className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[#59636A]">{whenLabel}</div>
          <div className="mt-1.5 text-[20px] font-bold" data-testid="portal-week-when">
            {whenLine}
          </div>
        </div>
        {(
          [
            ["portal-week-waves", view.counts.waves, t.waves],
            ["portal-week-placements", view.counts.placements, t.placements],
            ["portal-week-judges", view.counts.judges, t.judges],
          ] as const
        ).map(([id, value, label]) => (
          <div key={id} data-testid={id} className="border-l border-[#E3E6E8] px-[30px] py-[26px]">
            <b className="block font-serif text-[40px] leading-none">{formatCount(value, locale)}</b>
            <small className="text-[14px] text-[#59636A]">{label}</small>
          </div>
        ))}
      </section>

      <section data-testid="portal-how" data-block="3" className="pt-[96px]">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-[44px] leading-[1.02]">{t.how}</h2>
          <Link href={hrefFor("/how-it-works", locale)} className={LINK}>
            {t.rules}
          </Link>
        </div>
        <div className="grid gap-[18px]" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          {t.steps.map(([title, line], index) => (
            <article key={title} data-testid={`portal-step-${index + 1}`} className="rounded-[16px] border border-[#E3E6E8] bg-white px-6 pb-7 pt-[26px]">
              <div className="font-serif text-[64px] leading-none text-[#3D6B00]">{index + 1}</div>
              <b className="mt-[14px] block text-[20px]">{title}</b>
              <small className="mt-1.5 block text-[15px] text-[#59636A]">{line}</small>
            </article>
          ))}
        </div>
      </section>

      <section data-testid="waves-of-the-week" data-block="4" className="pt-[96px]">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-[44px] leading-[1.02]">{t.wavesTitle}</h2>
          <Link href={hrefFor("/sponsors", locale)} className={LINK}>
            {t.seatsLink}
          </Link>
        </div>
        <p className="mb-7 max-w-[760px] text-[19px] text-[#3A444A]">{t.wavesIntro}</p>
        <div className="grid items-center gap-[18px]" style={{ gridTemplateColumns: "1fr 1.35fr 1fr" }}>
          <div>
            <article data-testid="week-cover" className="relative flex aspect-video flex-col items-center justify-center rounded-[14px] bg-[#0B2E4F] text-center text-white">
              <span className="absolute right-[14px] top-3 font-serif text-[15px] opacity-85">GSR</span>
              <div className="font-serif text-[34px] leading-[1.02]">
                {t.coverLine1}
                <small className="block text-[24px]">{t.coverLine2}</small>
              </div>
              <div className="mt-3 text-[12px] tracking-[0.2em] opacity-85">{weekSeasonLine(view.coverWeek, SEASON_ONE.vintage)}</div>
            </article>
            <p className={LAB}>{t.coverLab}</p>
          </div>
          <div>
            <div data-testid="portal-week-video" className="overflow-hidden rounded-[14px] bg-[#0B0D0E]">
              <EnvelopedVideo src={SHOWCASE_ENVELOPE_SRC} testId="portal-week-player" />
            </div>
            <p className={LAB}>{t.waveLab}</p>
          </div>
          <div>
            <article data-testid="week-back-cover" className="relative flex aspect-video flex-col items-center justify-center rounded-[14px] bg-[#0B2E4F] px-4 text-center text-white">
              <span className="absolute right-[14px] top-3 font-serif text-[15px] opacity-85">GSR</span>
              <div className="font-serif text-[30px] leading-[1.02]">{t.backTitle}</div>
              {mention ? (
                <p data-testid="portal-back-presenter" className="mt-2 text-[13px] tracking-[0.08em]">
                  {mention}
                </p>
              ) : null}
              <div className="mt-2.5 text-[15px]">{t.backLine}</div>
              <div className="mt-1 text-[12px] opacity-70">gsr.surf</div>
            </article>
            <p className={LAB}>{t.backLab}</p>
          </div>
        </div>
      </section>

      <section data-testid="portal-judges" data-block="5" className="pt-[96px]">
        <div className="grid items-center gap-[56px]" style={{ gridTemplateColumns: "minmax(0, 1fr) 640px" }}>
          <div>
            <h2 className="font-serif text-[44px] leading-[1.02]">{t.who}</h2>
            <p className="mt-3 text-[19px] text-[#3A444A]">{t.whoIntro}</p>
            <ul className="mt-2 list-none">
              {t.checks.map((line) => (
                <li key={line} className="flex gap-3 border-t border-[#E3E6E8] py-2.5 text-[17px]">
                  <span className="font-extrabold text-[#3D6B00]" aria-hidden="true">
                    ✓
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <PortalYouTube id={HOME_VIDEOS.howJudging} title={t.judgingVideo} testId="portal-video-judging" />
        </div>
        <div className="mt-7 grid gap-[14px]" style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}>
          {t.colleges.map(([name, body, pay, isPaid], index) => (
            <article key={name} data-testid={`portal-college-${index + 1}`} className="rounded-[14px] border border-[#E3E6E8] bg-white p-[18px]">
              <b className="block font-serif text-[22px] leading-none">{name}</b>
              <small className="mt-1.5 block text-[14px] text-[#59636A]" style={{ minHeight: 60 }}>
                {body}
              </small>
              <span className={`mt-2.5 inline-block rounded-[6px] px-2 py-[3px] text-[12px] font-bold uppercase tracking-[0.06em] ${isPaid ? "bg-[#C8FF3D]" : "bg-[#EEF1F2]"}`}>
                {index === 3 ? pay.replace(/^3%/, paid) : index === 4 ? pay.replace(/^3%/, legendsPaid) : pay}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section data-testid="portal-season" data-block="6" className="pt-[96px]">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-[44px] leading-[1.02]">{t.seasonTitle}</h2>
          <Link href={hrefFor("/calendar", locale)} className={LINK}>
            {t.calendar}
          </Link>
        </div>
        <p className="text-[19px] text-[#3A444A]">{t.seasonIntro}</p>
        <div
          data-testid="portal-week-chart"
          className="mt-[18px] grid gap-1"
          style={{ gridTemplateColumns: `repeat(${view.weekTotal}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {view.marks.map((mark, index) => (
            <i
              key={index}
              data-state={mark}
              className={
                mark === "done"
                  ? "block h-[34px] rounded-[4px] bg-[#3D6B00]"
                  : mark === "current"
                    ? "block h-[34px] rounded-[4px] bg-[#C8FF3D] outline outline-2 outline-[#0B0D0E]"
                    : "block h-[34px] rounded-[4px] bg-[#E3E7EA]"
              }
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[13px] text-[#59636A]">
          <span>{t.weekStart}</span>
          <span data-testid="portal-week-marker">{middle}</span>
          <span>{t.weekEnd}</span>
        </div>
      </section>

      <section data-testid="portal-nothing" data-block="7" className="pt-[96px]">
        <div className="mb-3">
          <h2 className="font-serif text-[44px] leading-[1.02]">{t.nothing}</h2>
        </div>
        <div className="grid gap-[18px]" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.3fr)" }}>
          <article className="rounded-[16px] border border-[#E3E6E8] bg-white p-7">
            <b className="block text-[22px]">{t.constitution}</b>
            <small className="mt-2 block text-[15px] text-[#59636A]">{t.constitutionBody}</small>
            <Link href={hrefFor("/constitution", locale)} className={`mt-4 inline-block ${LINK}`}>
              {t.read}
            </Link>
          </article>
          <article data-testid="portal-public-log" className="rounded-[16px] border border-[#E3E6E8] bg-white p-7">
            <b className="block text-[22px]">{t.log}</b>
            <small className="mt-2 block text-[15px] text-[#59636A]">{t.logBody}</small>
            <Link href={hrefFor("/audit", locale)} className={`mt-4 inline-block ${LINK}`}>
              {t.verify}
            </Link>
          </article>
          <article data-testid="portal-eighty-four" className="rounded-[16px] bg-[#0B2E1A] px-[30px] py-7 text-white">
            <div className="font-serif text-[104px] leading-[0.9] text-[#C8FF3D]">{community}%</div>
            <b className="mt-2 block text-[22px]">{t.backCommunity}</b>
            <small className="mt-1.5 block text-[15px] text-[#CFE6C0]">{t.backBody(surfers, judgeShare, house)}</small>
            <div className="mt-[18px] flex h-[14px] overflow-hidden rounded-[7px]" data-testid="portal-split-bar">
              <i className="block bg-[#C8FF3D]" style={{ width: `${surfers}%` }} />
              <i className="block bg-[#7FC24A]" style={{ width: `${judgeShare}%` }} />
              <i className="block bg-[#3A5A46]" style={{ width: `${house}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-[#CFE6C0]">
              <span>
                {surfers}% {t.barSurfers}
              </span>
              <span>
                {judgeShare}% {t.barJudges}
              </span>
              <span>
                {house}% {t.barHouse}
              </span>
            </div>
          </article>
        </div>
      </section>

      <section data-testid="portal-brands" data-block="8" className="pt-[96px]">
        <div className="grid items-center gap-[56px]" style={{ gridTemplateColumns: "640px minmax(0, 1fr)" }}>
          <PortalYouTube id={HOME_VIDEOS.howSponsorship} title={t.brandVideo} testId="portal-video-sponsor" />
          <div>
            <h2 className="font-serif text-[44px] leading-[1.02]">{t.brands}</h2>
            <p className="mt-3 text-[19px] text-[#3A444A]">{t.brandsIntro}</p>
            <div className="mt-[22px] grid grid-cols-3 gap-[14px]">
              {t.brandSeats.map(([title, line]) => (
                <article key={title} className="rounded-[14px] border border-[#E3E6E8] bg-white p-[18px]">
                  <b className="block font-serif text-[20px] leading-none">{title}</b>
                  <small className="mt-1.5 block text-[14px] text-[#59636A]">{line}</small>
                </article>
              ))}
            </div>
            <Link href={hrefFor("/sponsors", locale)} className={`mt-[18px] inline-block ${LINK}`}>
              {t.seatsLink}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
