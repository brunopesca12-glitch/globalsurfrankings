import Link from "next/link";
import { DraftTag } from "@/components/DraftTag";
import { COMPETITOR_RAIL_BPS, JUDGE_RAIL_BPS, PLATFORM_RAIL_BPS, SURFER_RAIL_BPS } from "@/lib/constitution";
import { HIGHLIGHTER } from "@/lib/highlighter";
import type { Locale } from "@/lib/locale-path";

export const PUBLIC_REPO_URL = "https://github.com/brunopesca12-glitch/globalsurfrankings";

const pct = (bps: number) => `${bps / 100}%`;

/**
 * The public × private line (Bruno 09/12 10:18) is only true once the desk's anti-fraud rules leave the
 * public repository. The code side moved in #217 (lib/desk-rules.ts): the real rules arrive only through
 * GSR_DESK_RULES. Production shows the line only when that variable is set (the presence is checked,
 * the value is never read here); staging shows it as a draft for review.
 */
export function showPrivateRulesLine(env: { [key: string]: string | undefined } = process.env): boolean {
  if (env.VERCEL_ENV === "production") return Boolean(env.GSR_DESK_RULES?.trim());
  return true;
}

/** Drafts (Kai writes the final text; Bruno approves). Numbers come from lib/constitution.ts only. */
export const ABOUT_COPY = {
  en: {
    kicker: "Global Surf Rankings",
    title: `${pct(SURFER_RAIL_BPS)} goes back to the community.`,
    body: `Global Surf Rankings gives ${pct(SURFER_RAIL_BPS)} of every revenue back to the surfing community: ${pct(COMPETITOR_RAIL_BPS)} to the surfers who compete and ${pct(JUDGE_RAIL_BPS)} to the judges' fund. The house keeps ${pct(PLATFORM_RAIL_BPS)}. The split is set in the`,
    constitution: "Constitution",
    parts: [
      [pct(COMPETITOR_RAIL_BPS), "to the surfers who compete"],
      [pct(JUDGE_RAIL_BPS), "to the judges' fund"],
      [pct(PLATFORM_RAIL_BPS), "stays with the house"],
    ],
    openTitle: "Open Execution",
    open: "The judging and ranking engine runs in the open. The code is public, and the documentation explains how judging works, how the ranking is calculated and how custody works.",
    code: "GitHub",
    docs: "Documentation",
    rules: "Competition rules",
    privateLine:
      "The judging and ranking engine is open and documented. The desk robot's anti-fraud rules stay private and are not in the public repository, because publishing them would teach people how to cheat.",
    privateNote: "Goes live only together with the move of the desk rules to the private repository.",
  },
  pt: {
    kicker: "Global Surf Rankings",
    title: `${pct(SURFER_RAIL_BPS)} volta para a comunidade.`,
    body: `A Global Surf Rankings entrega ${pct(SURFER_RAIL_BPS)} de toda e qualquer receita para a comunidade do surfe: ${pct(COMPETITOR_RAIL_BPS)} para os surfistas que competem e ${pct(JUDGE_RAIL_BPS)} para o fundo dos juízes. A casa fica com ${pct(PLATFORM_RAIL_BPS)}. A divisão está fixada na`,
    constitution: "Constituição",
    parts: [
      [pct(COMPETITOR_RAIL_BPS), "para os surfistas que competem"],
      [pct(JUDGE_RAIL_BPS), "para o fundo dos juízes"],
      [pct(PLATFORM_RAIL_BPS), "fica com a casa"],
    ],
    openTitle: "Open Execution",
    open: "O motor de julgamento e de ranking roda às claras. O código é público, e a documentação explica como funciona o julgamento, como o ranking é calculado e como funciona a custódia.",
    code: "GitHub",
    docs: "Documentação",
    rules: "Regras da competição",
    privateLine:
      "O motor de julgamento e de ranking é aberto e documentado. As regras anti-fraude do robô da mesa ficam privadas e não estão no repositório público, porque expô-las ensinaria a burlar.",
    privateNote: "Só vai ao ar junto com a mudança das regras da mesa para o repositório privado.",
  },
} as const;

/** /about as a short manifesto (Bruno 09/12 10:16–10:18). No founder: no name, photo or bio (10:17). */
export function AboutManifesto({ locale }: { locale: Locale }) {
  const t = ABOUT_COPY[locale];
  const pt = locale === "pt";
  return (
    <article data-testid="about-manifesto">
      <section className="bg-ocean text-paper">
        <div className="mx-auto max-w-4xl px-5 py-16 md:py-24">
          <p className="flex items-center gap-3 text-xs uppercase tracking-[0.28em] text-sand">
            {t.kicker} <DraftTag locale={locale} />
          </p>
          <h1 className="mt-6 font-serif text-5xl leading-[0.95] md:text-7xl">{t.title}</h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-paper/85">
            {t.body}{" "}
            <Link href={pt ? "/pt/constitution" : "/constitution"} className="underline">
              {t.constitution}
            </Link>
            .
          </p>
          <ul className="mt-10 grid gap-3 sm:grid-cols-3">
            {t.parts.map(([value, label]) => (
              <li key={label} className="rounded-[10px] border border-paper/30 px-4 py-4">
                <p className="font-serif text-5xl">{value}</p>
                <p className="mt-1 text-sm text-paper/85">{label}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-5 py-14" data-testid="open-execution">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-4xl">{t.openTitle}</h2>
          <DraftTag locale={locale} />
        </div>
        <p className="mt-4 max-w-2xl leading-relaxed text-ink/80">{t.open}</p>
        {showPrivateRulesLine() ? (
          <p className="mt-4 max-w-2xl leading-relaxed" data-testid="about-private-rules">
            <mark className={`${HIGHLIGHTER} text-ink`}>{t.privateLine}</mark>
            <span className="mt-1 block text-[12px] text-[#6b4e00]">{t.privateNote}</span>
          </p>
        ) : null}
        <ul className="mt-6 flex flex-wrap gap-3 text-sm">
          <li>
            <a href={PUBLIC_REPO_URL} className="inline-flex min-h-11 items-center border border-ocean px-4 py-2 text-ocean" rel="noopener" target="_blank">
              {t.code}
            </a>
          </li>
          <li>
            <a href={`${PUBLIC_REPO_URL}#readme`} className="inline-flex min-h-11 items-center border border-ocean px-4 py-2 text-ocean" rel="noopener" target="_blank">
              {t.docs}
            </a>
          </li>
          <li>
            <Link href={pt ? "/pt/rules" : "/rules"} className="inline-flex min-h-11 items-center border border-ocean px-4 py-2 text-ocean">
              {t.rules}
            </Link>
          </li>
        </ul>
      </section>
    </article>
  );
}
