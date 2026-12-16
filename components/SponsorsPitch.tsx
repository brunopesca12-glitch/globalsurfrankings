import Link from "next/link";
import type { ReactNode } from "react";
import { DraftTag } from "@/components/DraftTag";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { SponsorVideoSlot } from "@/components/HomeShowcase";
import { WaveClip } from "@/components/WaveClip";
import { publicPlayback } from "@/lib/envelope";
import { HIGHLIGHTER } from "@/lib/highlighter";
import type { Locale } from "@/lib/locale-path";
import type { SponsorSample } from "@/lib/sponsor-samples";

/**
 * Sponsors commercial copy (Bruno 14/12 20:55 item 10, 15/12 06:06 item 10a, 15/12 14:33 item 10b,
 * 15/12 14:58 item 13, 16/12 14:27). Drafts, marked on screen. No invented brand: the placeholder is
 * [YOUR BRAND]. Envelope positions follow the new Art. 32 (official file line 253) and item 11.
 * Card 1 keeps the enveloped wave on the left. Card 2 mirrors it at desktop width only.
 */

type SeatId = "founding" | "modality" | "subranking";

export const SPONSOR_BRANDS = {
  founding: "[YOUR BRAND]",
  modality: "[YOUR BRAND]",
  subranking: "[YOUR BRAND]",
} as const;

/** Item 11: the three columns of the nomenclature. Names are the official English names in both locales. */
export const NOMENCLATURE = [
  { col1: "Tube", col2: "Tube of the Week", col3: "Tube Rider of the Year" },
  { col1: "Aerial", col2: "Aerial of the Week", col3: "Aerialist of the Year" },
  { col1: "Paddle-In", col2: "Big Wave of the Week", col3: "Paddle-In Champion of the Year" },
  { col1: "Small-Wave", col2: "Small-Wave Ride of the Week", col3: "Small-Wave Surfer of the Year" },
  { col1: "Frontside", col2: "Frontside Line of the Week", col3: "Frontside Surfer of the Year" },
  { col1: "Backside", col2: "Backside Line of the Week", col3: "Backside Surfer of the Year" },
  { col1: "Pool", col2: "Wave Pool Ride of the Week", col3: "Pool Rider of the Year" },
] as const;

export const SPONSORS_PITCH = {
  en: {
    whatTitle: "What GSR is",
    what:
      "GSR is the weekly global surf ranking by video submission. Surfers everywhere film their best wave, submit it and judge each other's waves, and every Monday the boards drop: seven modalities, six divisions, men's and women's, and one Season World Ranking that crowns the world champion.",
    deliveryStrong: "Your media delivery happens on Instagram, not here.",
    delivery:
      "GSR.surf is the clearance and custody house — the ledger that validates every wave, judgment and ranking. After a wave is ranked, the athlete can download the enveloped wave and post it on Instagram, carrying your brand with it.",
    seatsTitle: "Three seats",
    example: "Example brand",
    envelope: "Enveloped wave · GSR standard",
    envelopeSoon: "Envelope sample coming soon",
    seats: {
      founding: {
        title: "Founding Presenter",
        where: "League seat · back cover and league leaderboard",
        body:
          "One company presents the whole league. Its name is a discreet subtitle under Global Surf Rankings on the back cover of every enveloped wave, never larger than Global Surf Rankings, and it signs the league. It does not appear on the cover. It presents the league; it does not own the league, the name, the platform or the intellectual property.",
      },
      modality: {
        title: "Modality Presenter",
        where: "Modality seat · cover of that modality",
        body:
          "Each of the seven modalities is a season-long tour with its own board. A Modality Presenter begins the week's name of one modality on the cover, before the wave: for example, [YOUR BRAND] Wave Pool Ride of the Week.",
      },
      subranking: {
        title: "Sub-ranking Sponsor",
        where: "Sub-ranking seat · sub-ranking surface and extra card",
        body:
          "Sub-rankings are the boards of a crew, a spot or a company, each on its own page. What is bought is the sub-ranking's surface (page, widget, Monday cards) and the sub-ranking card of up to 1.5 s, after the back cover, only when the wave is shown within that sponsored sub-ranking.",
      },
    },
    frames: {
      foundingBack: "Back cover · discreet subtitle",
      foundingBoard: "League leaderboard",
      modalityCover: "Cover · before the wave",
      modalityBoard: "Modality board",
      subSurface: "Sub-ranking surface · its leaderboard",
      subCard: "Extra card · up to 1.5 s, after the back cover",
    },
    namesTitle: "The names: three columns",
    namesLead:
      "Column 1 is the raw modality, on the platform buttons. Column 2 is the week's name, on the content covers, beginning with the Modality Sponsor when there is one. Column 3 is the annual title, with the suffix “presented by [Leaderboard Sponsor]”.",
    namesHead: ["1 · Modality (platform buttons)", "2 · Week (content covers)", "3 · Annual title"],
    namesCol2Prefix: "[Modality Sponsor]",
    namesCol3Suffix: "presented by [Leaderboard Sponsor]",
    namesOverall: "Overall: Global Surfer of the Year presented by [Leaderboard Sponsor]",
    boardTitle: "Who signs the sub-ranking leaderboard",
    boardLead:
      "The sub-ranking sponsor signs that sub-ranking's leaderboard. That leaderboard is no longer global: it is signed by its sponsor.",
    boardAlone: "Without a league Founding Presenter / Leaderboard Sponsor",
    boardWith: "With a league Founding Presenter / Leaderboard Sponsor, the sub-ranking brand becomes the first name",
    tendersTitle: "Tenders and minimum bids",
    tendersLead:
      "How seats and sub-rankings are sold, the minimum bids and the published standard contract are on the tenders page.",
    tendersLink: "See the tenders and minimum bids",
  },
  pt: {
    whatTitle: "O que é a GSR",
    what:
      "A GSR é o ranking mundial semanal do surfe por envio de vídeo. Surfistas do mundo inteiro filmam a melhor onda, enviam e julgam as ondas uns dos outros, e toda segunda os quadros saem: sete modalidades, seis divisões, masculinas e femininas, e um Ranking Mundial da Temporada que coroa o campeão mundial.",
    deliveryStrong: "A entrega de mídia da sua marca acontece no Instagram, não aqui.",
    delivery:
      "O GSR.surf é o centro de compensação e de custódia da liga, o registro que valida cada onda, cada julgamento e cada ranking. Depois que a onda é ranqueada, o atleta pode baixar a onda envelopada e postá-la no Instagram, levando a sua marca junto.",
    seatsTitle: "Três cadeiras",
    example: "Marca de exemplo",
    envelope: "Onda envelopada · padrão GSR",
    envelopeSoon: "Amostra do envelope em breve",
    seats: {
      founding: {
        title: "Apresentador fundador",
        where: "Cadeira da liga · contracapa e leaderboard da liga",
        body:
          "Uma empresa apresenta a liga inteira. O nome dela é um subtítulo discreto abaixo de Global Surf Rankings na contracapa de cada onda envelopada, nunca maior que Global Surf Rankings, e assina a liga. Ele não aparece na capa. Ela apresenta a liga; não é dona da liga, do nome, da plataforma nem da propriedade intelectual.",
      },
      modality: {
        title: "Apresentador da modalidade",
        where: "Cadeira da modalidade · capa daquela modalidade",
        body:
          "Cada uma das sete modalidades é um circuito da temporada inteira, com quadro próprio. O Apresentador da modalidade começa o nome da semana de uma modalidade na capa, antes da onda: por exemplo, [YOUR BRAND] Wave Pool Ride of the Week.",
      },
      subranking: {
        title: "Patrocinador de sub-ranking",
        where: "Cadeira do sub-ranking · superfície do sub-ranking e cartão extra",
        body:
          "Sub-rankings são os quadros de uma turma, de um pico ou de uma empresa, cada um na sua própria página. O que se compra é a superfície do sub-ranking (página, widget, cartões de segunda) e o cartão do sub-ranking de até 1,5 s, depois da contracapa, só quando a onda aparece dentro daquele sub-ranking patrocinado.",
      },
    },
    frames: {
      foundingBack: "Contracapa · subtítulo discreto",
      foundingBoard: "Leaderboard da liga",
      modalityCover: "Capa · antes da onda",
      modalityBoard: "Quadro da modalidade",
      subSurface: "Superfície do sub-ranking · o leaderboard dele",
      subCard: "Cartão extra · até 1,5 s, depois da contracapa",
    },
    namesTitle: "Os nomes: três colunas",
    namesLead:
      "A coluna 1 é a modalidade crua, nos botões da plataforma. A coluna 2 é o nome da semana, nas capas do conteúdo, começando pelo Apresentador da modalidade quando houver. A coluna 3 é o título anual, com o sufixo “apresentado por [Patrocinador do leaderboard]”.",
    namesHead: ["1 · Modalidade (botões da plataforma)", "2 · Semana (capas do conteúdo)", "3 · Título anual"],
    namesCol2Prefix: "[Apresentador da modalidade]",
    namesCol3Suffix: "apresentado por [Patrocinador do leaderboard]",
    namesOverall: "Geral: Global Surfer of the Year apresentado por [Patrocinador do leaderboard]",
    boardTitle: "Quem assina o leaderboard do sub-ranking",
    boardLead:
      "O patrocinador do sub-ranking assina o leaderboard daquele sub-ranking. Esse leaderboard deixa de ser global: passa a ser assinado pelo patrocinador dele.",
    boardAlone: "Sem Apresentador fundador / Patrocinador do leaderboard da liga",
    boardWith: "Com Apresentador fundador / Patrocinador do leaderboard da liga, a marca do sub-ranking vira o prenome",
    tendersTitle: "Editais e lances mínimos",
    tendersLead:
      "Como as cadeiras e os sub-rankings são vendidos, os lances mínimos e o contrato padrão publicado estão na página de editais.",
    tendersLink: "Ver os editais e os lances mínimos",
  },
} as const;

function FrameBox({
  children,
  label,
  tone,
  testId,
}: {
  children: ReactNode;
  label: string;
  tone: "dark" | "light";
  testId: string;
}) {
  return (
    <figure data-testid={testId} className="min-w-0">
      <div
        className={
          "relative flex aspect-video flex-col items-center justify-center gap-1 rounded-[10px] px-3 text-center " +
          (tone === "dark" ? "bg-[#0b2e4f] text-[#f5f1e8]" : "border border-[#d9dde0] bg-[#f4f6f6] text-[#0b0d0e]")
        }
      >
        <span className="absolute right-2 top-2 font-serif text-[11px] opacity-70">GSR</span>
        {children}
      </div>
      <figcaption className="mt-1.5 text-[12px] text-[#59636a]">{label}</figcaption>
    </figure>
  );
}

/** Founding Presenter: back cover, discreet subtitle under Global Surf Rankings (Art. 32; Bruno 15/12 07:14). */
function FoundingFrames({ locale }: { locale: Locale }) {
  const f = SPONSORS_PITCH[locale].frames;
  return (
    <>
      <FrameBox tone="dark" label={f.foundingBack} testId="sponsor-frame-founding-back">
        <span className="font-serif text-[20px] leading-tight md:text-[24px]">Global Surf Rankings</span>
        <span data-testid="sponsor-brand-founding" className="text-[11px] tracking-[0.18em] opacity-75">
          presented by {SPONSOR_BRANDS.founding}
        </span>
        <span className="mt-1 text-[12px] opacity-85">The best surfer wins.</span>
        <span className="text-[11px] opacity-70">www.GlobalSurfRankings.com</span>
      </FrameBox>
      <FrameBox tone="light" label={f.foundingBoard} testId="sponsor-frame-founding-board">
        <span className="text-[11px] uppercase tracking-[0.2em] opacity-60">Leaderboard</span>
        <span className="font-serif text-[18px] leading-tight">Global Surf Rankings</span>
        <span className="text-[11px] tracking-[0.18em] text-[#59636a]">presented by {SPONSOR_BRANDS.founding}</span>
      </FrameBox>
    </>
  );
}

/** Modality Presenter: begins the week's name on the cover, two lines when long (Art. 32; approved 15/12 14:37). */
function ModalityFrames({ locale }: { locale: Locale }) {
  const f = SPONSORS_PITCH[locale].frames;
  return (
    <>
      <FrameBox tone="dark" label={f.modalityCover} testId="sponsor-frame-modality-cover">
        <span className="font-serif text-[20px] leading-tight md:text-[24px]">
          <span data-testid="sponsor-brand-modality" className="italic">
            {SPONSOR_BRANDS.modality}
          </span>{" "}
          Wave Pool Ride
        </span>
        <span className="font-serif text-[16px] leading-tight opacity-90 md:text-[19px]">of the Week</span>
        <span className="mt-2 text-[11px] uppercase tracking-[0.2em] opacity-70">Week 1 · Season 2027</span>
      </FrameBox>
      <FrameBox tone="light" label={f.modalityBoard} testId="sponsor-frame-modality-board">
        <span className="font-serif text-[18px] leading-tight">Pool</span>
        <span className="text-[12px] text-[#59636a]">
          <span className="italic">{SPONSOR_BRANDS.modality}</span> Wave Pool Ride of the Week
        </span>
      </FrameBox>
    </>
  );
}

/** Sub-ranking sponsor: the sub-ranking surface and the extra card after the back cover (Art. 32, Art. 33; item 13). */
function SubrankingFrames({ locale }: { locale: Locale }) {
  const f = SPONSORS_PITCH[locale].frames;
  return (
    <>
      <FrameBox tone="light" label={f.subSurface} testId="sponsor-frame-subranking-surface">
        <span className="text-[11px] uppercase tracking-[0.2em] opacity-60">#saopaulosurfclub</span>
        <span className="font-serif text-[17px] leading-tight">São Paulo Surf Club Ranking</span>
        <span data-testid="sponsor-brand-subranking" className="text-[11px] tracking-[0.18em] text-[#59636a]">
          by {SPONSOR_BRANDS.subranking}
        </span>
        <span className="mt-2 flex w-3/4 flex-col gap-1" aria-hidden="true">
          <span className="h-1.5 rounded bg-[#d9dde0]" />
          <span className="h-1.5 w-5/6 rounded bg-[#d9dde0]" />
          <span className="h-1.5 w-2/3 rounded bg-[#d9dde0]" />
        </span>
      </FrameBox>
      <FrameBox tone="dark" label={f.subCard} testId="sponsor-frame-subranking-card">
        <span className="font-serif text-[20px] leading-tight md:text-[24px]">São Paulo Surf Club</span>
        <span className="text-[12px] tracking-[0.18em] opacity-85">by {SPONSOR_BRANDS.subranking}</span>
      </FrameBox>
    </>
  );
}

function SampleEnvelope({
  sample,
  locale,
  label,
  soon,
  testId,
}: {
  sample?: SponsorSample;
  locale: Locale;
  label: string;
  soon: string;
  testId: string;
}) {
  if (!sample)
    return (
      <figure data-testid={testId} data-video-slot="placeholder" className="min-w-0">
        <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#9aa4aa] bg-[#f4f6f6] p-4 text-center">
          <span className="font-serif text-[22px] leading-tight text-[#0b0d0e]">{label}</span>
          <span className="text-[13px] text-[#59636a]">{soon}</span>
        </div>
      </figure>
    );
  const playback = publicPlayback(sample.entryId, true, sample.original);
  return (
    <figure data-testid={testId} className="min-w-0">
      <div className="relative aspect-video overflow-hidden rounded-[10px] bg-ocean">
        <WaveClip
          className="h-full w-full object-cover"
          controls
          muted
          playsInline
          preload="metadata"
          hold
          src={playback.src ?? sample.original}
          surfPoster={playback.posterFrame}
        />
        <EnvelopeDownload entryId={sample.entryId} slug={sample.slug} locale={locale} />
      </div>
      <figcaption className="mt-1.5 text-[12px] text-[#59636a]">{label}</figcaption>
    </figure>
  );
}

/**
 * Card 1: enveloped wave on the left, frames on the right.
 * Card 2 mirrors that at md and up (frames left, wave right). Below md the wave stays above the frames,
 * the same stack as card 1: the wave is visually first (`order-1`) and the frames follow (`order-2`).
 */
function SeatMedia({
  id,
  locale,
  sample,
  label,
  soon,
}: {
  id: SeatId;
  locale: Locale;
  sample?: SponsorSample;
  label: string;
  soon: string;
}) {
  const frames = id === "founding" ? <FoundingFrames locale={locale} /> : id === "modality" ? <ModalityFrames locale={locale} /> : <SubrankingFrames locale={locale} />;
  const wave = <SampleEnvelope sample={sample} locale={locale} label={label} soon={soon} testId={"sponsor-envelope-" + id} />;
  if (id === "modality") {
    return (
      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1.4fr]" data-testid="sponsor-seat-media-modality">
        <div className="order-2 grid gap-3 md:order-1" data-testid="sponsor-frames-modality">
          {frames}
        </div>
        <div className="order-1 md:order-2">{wave}</div>
      </div>
    );
  }
  return (
    <div className="mt-5 grid gap-4 md:grid-cols-[1.4fr_1fr]" data-testid={"sponsor-seat-media-" + id}>
      {wave}
      <div className="grid gap-3" data-testid={"sponsor-frames-" + id}>
        {frames}
      </div>
    </div>
  );
}

const SEAT_ORDER: SeatId[] = ["founding", "modality", "subranking"];

/** Each seat has its own look, so Founding and Modality never read as the same seat (Bruno 15/12 06:06). */
const SEAT_STYLE: Record<SeatId, { card: string; badge: string }> = {
  founding: { card: "border-[#0b2e4f]/30 bg-[#f7f5f0]", badge: "bg-[#0b2e4f] text-[#f5f1e8]" },
  modality: { card: "border-[#d9dde0] bg-white", badge: "border border-[#0b0d0e] bg-white text-[#0b0d0e]" },
  subranking: { card: "border-dashed border-[#9aa4aa] bg-[#f4f6f6]", badge: "bg-[#59636a] text-white" },
};

/**
 * Sponsors page top (Bruno 09/12 10:09–10:13, final structure 10:11): reserved sponsor video space (items 10a, 13),
 * "What GSR is" with the Instagram line highlighted, then one block per seat: text, the enveloped wave, and frames
 * showing where the brand sits, with the invented example brands (item 13). Then the three-column nomenclature,
 * the sub-ranking leaderboard rule (item 10b) and the link to /tenders (item 13).
 */
export function SponsorsPitch({ locale, samples }: { locale: Locale; samples: SponsorSample[] }) {
  const t = SPONSORS_PITCH[locale];
  const pt = locale === "pt";
  return (
    <div data-testid="sponsors-pitch">
      <section className="mt-6" data-testid="sponsors-opening-video">
        <SponsorVideoSlot testId="sponsors-video-slot" tone="light" locale={locale} />
      </section>
      <section className="mt-6">
        <DraftTag locale={locale} />
        <h2 className="mt-3 font-serif text-3xl">{t.whatTitle}</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {t.what}{" "}
          <mark data-testid="sponsors-instagram" className={HIGHLIGHTER + " text-ink"}>
            <strong>{t.deliveryStrong}</strong> {t.delivery}
          </mark>
        </p>
      </section>
      <h2 className="mt-12 font-serif text-3xl">{t.seatsTitle}</h2>
      {SEAT_ORDER.map((id, index) => {
        const seat = t.seats[id];
        const style = SEAT_STYLE[id];
        return (
          <section key={id} data-testid={"sponsor-seat-" + id} className={"mt-6 rounded-[14px] border p-5 md:p-7 " + style.card}>
            <div className="flex items-center gap-3">
              <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-serif text-[18px] " + style.badge}>
                {index + 1}
              </span>
              <div>
                <h3 className="font-serif text-[28px] leading-tight">{seat.title}</h3>
                <p className="text-[12px] uppercase tracking-[0.16em] text-[#59636a]">
                  {seat.where} · {t.example}:{" "}
                  <span className={id === "modality" ? "italic normal-case tracking-normal" : "tracking-[0.12em]"}>{SPONSOR_BRANDS[id]}</span>
                </p>
              </div>
              <DraftTag locale={locale} className="ml-auto" />
            </div>
            <p className="mt-3 leading-relaxed text-ink/80">{seat.body}</p>
            <SeatMedia id={id} locale={locale} sample={samples[index] ?? samples[0]} label={t.envelope} soon={t.envelopeSoon} />
          </section>
        );
      })}

      <section className="mt-12" data-testid="sponsors-nomenclature">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-3xl">{t.namesTitle}</h2>
          <DraftTag locale={locale} />
        </div>
        <p className="mt-3 leading-relaxed text-ink/80">{t.namesLead}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#d9dde0] text-[12px] uppercase tracking-[0.12em] text-[#59636a]">
                {t.namesHead.map((h) => (
                  <th key={h} className="py-2 pr-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NOMENCLATURE.map((row) => (
                <tr key={row.col1} className="border-b border-[#eceff0]">
                  <td className="py-2 pr-3 font-medium">{row.col1}</td>
                  <td className="py-2 pr-3">
                    <span className="text-[#59636a]">{t.namesCol2Prefix}</span> {row.col2}
                  </td>
                  <td className="py-2 pr-3">
                    {row.col3} <span className="text-[#59636a]">{t.namesCol3Suffix}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[14px] text-ink/80">{t.namesOverall}</p>
      </section>

      <SubrankingLeaderboardRule locale={locale} />

      <section className="mt-12 rounded-[14px] border border-[#d9dde0] bg-white p-5 md:p-7" data-testid="sponsors-tenders-link">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-3xl">{t.tendersTitle}</h2>
          <DraftTag locale={locale} />
        </div>
        <p className="mt-3 leading-relaxed text-ink/80">{t.tendersLead}</p>
        <Link
          href={pt ? "/pt/tenders" : "/tenders"}
          className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[#0b0d0e] px-5 text-[15px] font-medium hover:bg-[#f4f6f6]"
        >
          {t.tendersLink} →
        </Link>
      </section>
    </div>
  );
}

/** Item 10b (Bruno 15/12 14:33, approved 14:37): shown on Sponsors and on /tenders. */
export function SubrankingLeaderboardRule({ locale }: { locale: Locale }) {
  const t = SPONSORS_PITCH[locale];
  return (
    <section className="mt-12" data-testid="subranking-leaderboard-rule">
      <div className="flex items-center gap-3">
        <h2 className="font-serif text-3xl">{t.boardTitle}</h2>
        <DraftTag locale={locale} />
      </div>
      <p className="mt-3 leading-relaxed text-ink/80">{t.boardLead}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <figure className="rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-4" data-testid="subranking-leaderboard-alone">
          <p className="font-serif text-[20px] leading-tight">
            São Paulo Surf Club Ranking <span className="text-[13px] tracking-[0.12em] text-[#59636a]">by {SPONSOR_BRANDS.subranking}</span>
          </p>
          <figcaption className="mt-2 text-[12px] text-[#59636a]">{t.boardAlone}</figcaption>
        </figure>
        <figure className="rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-4" data-testid="subranking-leaderboard-with-league">
          <p className="font-serif text-[20px] leading-tight">[YOUR BRAND] São Paulo Surf Club Ranking</p>
          <figcaption className="mt-2 text-[12px] text-[#59636a]">{t.boardWith}</figcaption>
        </figure>
      </div>
    </section>
  );
}
