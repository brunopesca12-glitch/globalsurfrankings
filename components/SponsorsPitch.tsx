import { DraftTag } from "@/components/DraftTag";
import { EnvelopeDownload } from "@/components/EnvelopeDownload";
import { VideoSlot } from "@/components/VideoSlot";
import { WaveClip } from "@/components/WaveClip";
import { publicPlayback } from "@/lib/envelope";
import { HIGHLIGHTER } from "@/lib/highlighter";
import type { Locale } from "@/lib/locale-path";
import type { SponsorSample } from "@/lib/sponsor-samples";


type Frame = { label: string; lines: string[] };
type Seat = { id: string; title: string; body: string; frames: Frame[] };

/** Drafts from Bruno's package (09/12 10:09–10:13). Kai writes the final text; Bruno approves. */
export const SPONSORS_PITCH = {
  en: {
    whatTitle: "What GSR is",
    what:
      "GSR is the weekly global surf ranking by video submission. Surfers everywhere film their best wave, submit it and judge each other's waves, and every Monday the boards drop: seven modalities, four divisions and one Season World Ranking that crowns the world champion.",
    deliveryStrong: "Your media delivery happens on Instagram, not here.",
    delivery:
      "GSR.surf is the clearance and custody house — the ledger that validates every wave, judgment and ranking. Every ranked athlete must post their enveloped wave on Instagram, carrying your brand with it.",
    seatsTitle: "Three seats",
    envelope: "Enveloped wave · GSR standard",
    envelopeSoon: "Envelope sample coming soon",
    seats: [
      {
        id: "founding",
        title: "Founding Presenter",
        body:
          "One company presents the whole league. Its name opens every enveloped wave, on every modality and division, for the full season: Global Surf Rankings presented by Founding Presenter. It presents the league; it does not own the league, the name, the platform or the intellectual property.",
        frames: [
          { label: "Opening card · 1.0 s", lines: ["GSR", "presented by {founding presenter company}", "Pool Ride · Men's Open"] },
          { label: "Closing card · 1.5 s", lines: ["gsr.surf", "presented by {founding presenter company}"] },
        ],
      },
      {
        id: "modality",
        title: "Modality Presenter",
        body:
          "Each of the seven modalities is a season-long tour with its own board. A Modality Presenter puts its name on one of them: on the opening card of every enveloped wave in that modality and on its board, all season.",
        frames: [
          { label: "Opening card · 1.0 s", lines: ["GSR", "Pool Ride presented by {your brand}", "Men's Open"] },
          { label: "Modality board", lines: ["Pool Ride", "presented by {your brand}"] },
        ],
      },
      {
        id: "subranking",
        title: "Sub-ranking Ownership",
        body:
          "Sub-rankings are the boards of a crew, a spot or a company, each on its own page. An owner takes one seat — here, the Best Aerial sub-ranking — and gets its own vignette of up to 1.5 s, after the wave and the title card.",
        frames: [
          { label: "Owner vignette · up to 1.5 s, after the wave", lines: ["Best Aerial sub-ranking", "{your brand}"] },
          { label: "Sub-ranking page", lines: ["#bestaerial", "owned by {your brand}"] },
        ],
      },
    ] as Seat[],
  },
  pt: {
    whatTitle: "O que é a GSR",
    what:
      "A GSR é o ranking mundial semanal do surfe por envio de vídeo. Surfistas do mundo inteiro filmam a melhor onda, enviam e julgam as ondas uns dos outros, e toda segunda os quadros saem: sete modalidades, quatro divisões e um Ranking Mundial da Temporada que coroa o campeão mundial.",
    deliveryStrong: "A entrega de mídia da sua marca acontece no Instagram, não aqui.",
    delivery:
      "O GSR.surf é a clearance house e a custody house da liga — o ledger que valida cada onda, cada julgamento e cada ranking. Todo atleta ranqueado precisa postar a onda envelopada no Instagram, levando a sua marca junto.",
    seatsTitle: "Três cadeiras",
    envelope: "Onda envelopada · padrão GSR",
    envelopeSoon: "Amostra do envelope em breve",
    seats: [
      {
        id: "founding",
        title: "Founding Presenter",
        body:
          "Uma empresa apresenta a liga inteira. O nome dela abre cada onda envelopada, em todas as modalidades e divisões, durante a temporada toda: Global Surf Rankings apresentado por Founding Presenter. Ela apresenta a liga; não é dona da liga, do nome, da plataforma nem da propriedade intelectual.",
        frames: [
          { label: "Cartão de abertura · 1,0 s", lines: ["GSR", "apresentado por {founding presenter company}", "Pool Ride · Men's Open"] },
          { label: "Cartão de fechamento · 1,5 s", lines: ["gsr.surf", "apresentado por {founding presenter company}"] },
        ],
      },
      {
        id: "modality",
        title: "Presenter da modalidade",
        body:
          "Cada uma das sete modalidades é um circuito da temporada inteira, com quadro próprio. O Presenter da modalidade coloca o nome em uma delas: no cartão de abertura de cada onda envelopada daquela modalidade e no quadro dela, a temporada toda.",
        frames: [
          { label: "Cartão de abertura · 1,0 s", lines: ["GSR", "Pool Ride apresentado por {your brand}", "Men's Open"] },
          { label: "Quadro da modalidade", lines: ["Pool Ride", "apresentado por {your brand}"] },
        ],
      },
      {
        id: "subranking",
        title: "Dono de sub-ranking",
        body:
          "Sub-rankings são os quadros de uma turma, de um pico ou de uma empresa, cada um na sua própria página. O dono ocupa uma cadeira — aqui, o sub-ranking de Best Aerial — e ganha uma vinheta própria de até 1,5 s, depois da onda e do cartão de título.",
        frames: [
          { label: "Vinheta do dono · até 1,5 s, depois da onda", lines: ["Sub-ranking de Best Aerial", "{your brand}"] },
          { label: "Página do sub-ranking", lines: ["#bestaerial", "dono: {your brand}"] },
        ],
      },
    ] as Seat[],
  },
} as const;

function BrandFrame({ frame }: { frame: Frame }) {
  const [head, ...rest] = frame.lines;
  return (
    <figure className="min-w-0">
      <div className="relative flex aspect-video flex-col items-center justify-center gap-1 rounded-[10px] bg-[#0b2e4f] px-3 text-center text-[#f5f1e8]">
        <span className="absolute right-2 top-2 font-serif text-[11px] opacity-80">GSR</span>
        <span className="font-serif text-[20px] leading-tight md:text-[24px]">{head}</span>
        {rest.map((line) => (
          <span key={line} className={`text-[12px] leading-snug md:text-[13px] ${line.includes("{") ? "rounded bg-[#ffe94d] px-1.5 font-semibold text-[#0b0d0e]" : "opacity-85"}`}>
            {line}
          </span>
        ))}
      </div>
      <figcaption className="mt-1.5 text-[12px] text-[#59636a]">{frame.label}</figcaption>
    </figure>
  );
}

function SampleEnvelope({ sample, locale, label, soon, testId }: { sample?: SponsorSample; locale: Locale; label: string; soon: string; testId: string }) {
  if (!sample) return <VideoSlot testId={testId} title={label} note={soon} />;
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
 * Sponsors page top (Bruno 09/12 10:09–10:13, final structure 10:11): "What GSR is" with the Instagram
 * line highlighted, then one block per seat — text, the enveloped wave, and frames showing where the
 * brand would sit with the literal placeholder. Operational details stay in the page footer.
 */
export function SponsorsPitch({ locale, samples }: { locale: Locale; samples: SponsorSample[] }) {
  const t = SPONSORS_PITCH[locale];
  return (
    <div data-testid="sponsors-pitch">
      <section className="mt-6">
        <DraftTag />
        <h2 className="mt-3 font-serif text-3xl">{t.whatTitle}</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {t.what}{" "}
          <mark data-testid="sponsors-instagram" className={`${HIGHLIGHTER} text-ink`}>
            <strong>{t.deliveryStrong}</strong> {t.delivery}
          </mark>
        </p>
      </section>
      <h2 className="mt-12 font-serif text-3xl">{t.seatsTitle}</h2>
      {t.seats.map((seat, index) => (
        <section key={seat.id} data-testid={`sponsor-seat-${seat.id}`} className="mt-6 rounded-[14px] border border-[#d9dde0] bg-white p-5 md:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#c8ff3d] font-serif text-[20px]">{index + 1}</span>
            <h3 className="font-serif text-[28px] leading-tight">{seat.title}</h3>
            <DraftTag className="ml-auto" />
          </div>
          <p className="mt-3 leading-relaxed text-ink/80">{seat.body}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <SampleEnvelope sample={samples[index] ?? samples[0]} locale={locale} label={t.envelope} soon={t.envelopeSoon} testId={`sponsor-envelope-${seat.id}`} />
            <div className="grid gap-3">
              {seat.frames.map((frame) => (
                <BrandFrame key={frame.label} frame={frame} />
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
