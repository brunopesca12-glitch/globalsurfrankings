import { DraftTag } from "@/components/DraftTag";
import { JudgingShowcase } from "@/components/JudgingShowcase";
import { COMPETITOR_RAIL_BPS, PURSE_WEIGHTS } from "@/lib/constitution";
import type { Locale } from "@/lib/locale-path";

const pct = (bps: number) => `${bps / 100}%`;

/**
 * Drafts from Bruno's package (09/12 10:21–10:22), marked RASCUNHO. Shares come from lib/constitution.ts
 * (PURSE_WEIGHTS inside COMPETITOR_RAIL_BPS); nothing new is promised. Kai writes the final text.
 */
export const HOW_IT_WORKS_COPY = {
  en: {
    worldTitle: "One world champion",
    world:
      "Above the ranking of every modality sits the Season World Ranking. It adds up the season points of every modality and crowns the world champion of the season. It is the ranking that opens by default on the home page.",
    friendsTitle: "And then, your friends",
    friends:
      "You don't have to beat the world. Start a sub-ranking with your crew — it doesn't matter if you're number 4,317 on the planet; what matters is where you stand among your friends.",
    friendsHint: "Signed in, your own name is always in bold, marked in green, with your real place.",
    layersTitle: "Three in one",
    layers: [
      "Every week is a full contest: it opens Monday and closes the next Monday.",
      "Every modality is a season-long tour.",
      "And above them all, one Season World Ranking crowns the world champion.",
      "Prize money follows the same three layers.",
      "Then make it personal: sub-rankings for your crew, your friends, or the locals of your break.",
    ],
    matrixTitle: "The 3, 3, 3",
    matrixNote: "Three parallel lists. Each list stands on its own; the rows are not a match line by line.",
    columns: [
      { title: "Rankings", items: ["Weekly contest", "Modality season", "Season World Ranking"] },
      { title: "Sponsorship", items: ["Founding Presenter", "Modality Presenter", "Sub-ranking owner"] },
      {
        title: "Prize",
        items: [
          `${pct(PURSE_WEIGHTS.weekly)} weekly race`,
          `${pct(PURSE_WEIGHTS.seasonTable)} season tables`,
          `${pct(PURSE_WEIGHTS.overall)} world champions' fund`,
        ],
        foot: `Shares of the ${pct(COMPETITOR_RAIL_BPS)}.`,
      },
    ],
    demoTitle: "See it work",
  },
  pt: {
    worldTitle: "Um campeão mundial",
    world:
      "Acima do ranking de cada modalidade existe o Ranking Mundial da Temporada. Ele soma os pontos da temporada de todas as modalidades e define o campeão mundial da temporada. É o ranking que abre por padrão na home.",
    friendsTitle: "E depois, os seus amigos",
    friends:
      "Você não precisa vencer o mundo. Abra um sub-ranking com a sua turma — não importa se você é o número 4.317 do planeta; o que importa é onde você está entre os seus amigos.",
    friendsHint: "Logado, o seu nome aparece sempre em negrito, com destaque verde e a sua posição real.",
    layersTitle: "Três em um",
    layers: [
      "Cada semana é um campeonato completo: abre na segunda e fecha na segunda seguinte.",
      "Cada modalidade é um circuito da temporada inteira.",
      "E acima de todos, um Ranking Mundial da Temporada define o campeão mundial.",
      "A premiação segue as mesmas três camadas.",
      "E aí fica pessoal: sub-rankings da sua turma, dos seus amigos ou dos locais do seu pico.",
    ],
    matrixTitle: "O 3, 3, 3",
    matrixNote: "Três listas paralelas. Cada lista vale por si; as linhas não se correspondem uma a uma.",
    columns: [
      { title: "Rankings", items: ["Campeonato semanal", "Temporada da modalidade", "Ranking Mundial da Temporada"] },
      { title: "Patrocínio", items: ["Apresentador fundador", "Apresentador da modalidade", "Dono de sub-ranking"] },
      {
        title: "Prêmio",
        items: [
          `${pct(PURSE_WEIGHTS.weekly)} corrida semanal`,
          `${pct(PURSE_WEIGHTS.seasonTable)} tabelas da temporada`,
          `${pct(PURSE_WEIGHTS.overall)} fundo dos campeões mundiais`,
        ],
        foot: `Partes dos ${pct(COMPETITOR_RAIL_BPS)}.`,
      },
    ],
    demoTitle: "Veja funcionando",
  },
} as const;

/** World champion, friends, the three layers and the 3, 3, 3 lists (text, upper part of /how-it-works). */
export function HowItWorksLayers({ locale }: { locale: Locale }) {
  const t = HOW_IT_WORKS_COPY[locale];
  return (
    <section data-testid="how-it-works-layers" className="mx-auto max-w-6xl space-y-12 px-5 py-16">
      <div className="grid gap-6 md:grid-cols-2">
        <div data-testid="how-world-champion" className="rounded-[14px] border border-[#c9e88a] bg-[#f3fbe2] p-6">
          <DraftTag locale={locale} />
          <h2 className="mt-3 font-serif text-4xl">{t.worldTitle}</h2>
          <p className="mt-3 leading-relaxed text-ink/85">{t.world}</p>
        </div>
        <div data-testid="how-friends" className="rounded-[14px] border border-[#d9dde0] bg-white p-6">
          <DraftTag locale={locale} />
          <h2 className="mt-3 font-serif text-4xl">{t.friendsTitle}</h2>
          <p className="mt-3 leading-relaxed text-ink/85">{t.friends}</p>
          <p className="mt-3 text-sm text-[#59636a]">
            <span className="rounded bg-[#c8ff3d] px-1.5 font-bold text-ink">{t.friendsHint}</span>
          </p>
        </div>
      </div>
      <div data-testid="how-layers">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-4xl">{t.layersTitle}</h2>
          <DraftTag locale={locale} />
        </div>
        <ol className="mt-4 space-y-2">
          {t.layers.map((line) => (
            <li key={line} className="max-w-3xl text-lg leading-snug text-ink/85">
              {line}
            </li>
          ))}
        </ol>
      </div>
      <div data-testid="how-matrix">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-4xl">{t.matrixTitle}</h2>
          <DraftTag locale={locale} />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {t.columns.map((column) => (
            <div key={column.title} data-testid="how-matrix-column" className="rounded-[14px] border border-[#d9dde0] bg-white p-4">
              <h3 className="inline-block rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-2.5 py-1 font-serif text-[22px]">{column.title}</h3>
              <ul className="mt-3 space-y-2">
                {column.items.map((item) => (
                  <li key={item} className="rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] px-3 py-2.5 text-[15px] font-medium">
                    {item}
                  </li>
                ))}
              </ul>
              {"foot" in column ? <p className="mt-2 text-[12px] text-[#59636a]">{column.foot}</p> : null}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-[#59636a]">{t.matrixNote}</p>
      </div>
    </section>
  );
}

/** The demo at the bottom of /how-it-works (10:20 correction): the same component as the home showcase. */
export function HowItWorksDemo({ locale }: { locale: Locale }) {
  return (
    <section data-testid="how-it-works-demo" className="border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-serif text-4xl">{HOW_IT_WORKS_COPY[locale].demoTitle}</h2>
        <div className="mt-6">
          <JudgingShowcase locale={locale} />
        </div>
      </div>
    </section>
  );
}
