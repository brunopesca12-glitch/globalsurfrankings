import Link from "next/link";
import { DraftTag } from "@/components/DraftTag";
import { SubrankingLeaderboardRule } from "@/components/SponsorsPitch";
import { ART33_EN, ART33_PRICE_FLOOR_EN, TITLE6_INTRO_EN } from "@/lib/constitution-text";
import type { Locale } from "@/lib/locale-path";

/**
 * /tenders (item 13, Bruno 15/12 14:58): seats and sub-rankings, minimum bids without any invented value.
 * The official Constitution sentences (Title 6 intro, line 249; Art. 33, line 257) are quoted literally in English,
 * because no official Portuguese Constitution text exists. Everything else is a draft, marked RASCUNHO.
 */
const COPY = {
  en: {
    title: "Tenders",
    lead: "Season One has no sponsor. This page is not an offer and creates no commitment on either side.",
    doorsTitle: "Two doors",
    doorsNote: "Constitution, Title 6, quoted literally:",
    seatsTitle: "Seats",
    seats:
      "The league presentation (Founding Presenter / Leaderboard Sponsor) and the modality titles (Modality Presenter) are seats, sold by the platform under a published standard contract.",
    subTitle: "Sub-rankings",
    sub: "Sub-rankings are sponsored self-service.",
    bidsTitle: "Minimum bids",
    bidsNote: "Constitution, Art. 33, quoted literally:",
    bids: "No numeric minimum bid is published on this page.",
    art33Note: "What the sub-ranking sponsor buys, Constitution, Art. 33, quoted literally:",
    back: "Back to Sponsors",
  },
  pt: {
    title: "Editais",
    lead: "A Season One não tem patrocinador. Esta página não é uma oferta e não cria compromisso de nenhuma das partes.",
    doorsTitle: "Duas portas",
    doorsNote: "Constituição, Título 6, citado literalmente (texto oficial em inglês):",
    seatsTitle: "Cadeiras",
    seats:
      "A apresentação da liga (Apresentador fundador / Patrocinador do leaderboard) e os títulos de modalidade (Apresentador da modalidade) são cadeiras, vendidas pela plataforma sob um contrato padrão publicado.",
    subTitle: "Sub-rankings",
    sub: "Os sub-rankings são patrocinados em autosserviço.",
    bidsTitle: "Lances mínimos",
    bidsNote: "Constituição, Art. 33, citado literalmente (texto oficial em inglês):",
    bids: "Nenhum lance mínimo numérico é publicado nesta página.",
    art33Note: "O que o patrocinador do sub-ranking compra, Constituição, Art. 33, citado literalmente (texto oficial em inglês):",
    back: "Voltar para Patrocinadores",
  },
} as const;

export function TendersView({ locale }: { locale: Locale }) {
  const t = COPY[locale];
  const pt = locale === "pt";
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14" data-testid="tenders-page">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">{t.title}</h1>
      <DraftTag locale={locale} className="mt-3" />
      <p className="mt-3 leading-relaxed text-ink/80">{t.lead}</p>

      <section className="mt-10" data-testid="tenders-doors">
        <h2 className="font-serif text-3xl">{t.doorsTitle}</h2>
        <p className="mt-3 text-[13px] text-[#59636a]">{t.doorsNote}</p>
        <blockquote lang="en" className="mt-2 border-l-2 border-[#0b2e4f]/40 pl-4 leading-relaxed text-ink/85">
          {TITLE6_INTRO_EN}
        </blockquote>
        <h3 className="mt-6 font-serif text-2xl">{t.seatsTitle}</h3>
        <p className="mt-2 leading-relaxed text-ink/80">{t.seats}</p>
        <h3 className="mt-6 font-serif text-2xl">{t.subTitle}</h3>
        <p className="mt-2 leading-relaxed text-ink/80">{t.sub}</p>
        <p className="mt-3 text-[13px] text-[#59636a]">{t.art33Note}</p>
        <blockquote lang="en" className="mt-2 border-l-2 border-[#0b2e4f]/40 pl-4 leading-relaxed text-ink/85">
          {ART33_EN}
        </blockquote>
      </section>

      <section className="mt-10" data-testid="tenders-minimum-bids">
        <h2 className="font-serif text-3xl">{t.bidsTitle}</h2>
        <p className="mt-3 text-[13px] text-[#59636a]">{t.bidsNote}</p>
        <blockquote lang="en" className="mt-2 border-l-2 border-[#0b2e4f]/40 pl-4 leading-relaxed text-ink/85">
          {ART33_PRICE_FLOOR_EN}
        </blockquote>
        <p className="mt-3 leading-relaxed text-ink/80">{t.bids}</p>
      </section>

      <SubrankingLeaderboardRule locale={locale} />

      <p className="mt-12 border-t border-line pt-6 text-sm">
        <Link href={pt ? "/pt/sponsors" : "/sponsors"} className="text-ocean hover:underline">
          ← {t.back}
        </Link>
      </p>
    </article>
  );
}
