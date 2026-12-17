import type { Metadata } from "next";
import Link from "next/link";
import { OpenedBallotList, type OpenedBallotRow } from "@/components/OpenedBallots";
import { loadOpenedBallots } from "@/lib/public-log/opened-label";
import { VerifyDesk } from "@/components/VerifyDesk";
import { getLocale } from "@/lib/locale";
import type { Locale } from "@/lib/locale-path";

export const metadata: Metadata = { title: "Verify a receipt" };

const COPY = {
  en: {
    kicker: "Monday",
    title: "Check a vote",
    lead: "A verdict receipt is public. Anyone can recompute it. Nothing here needs an account, and nothing is sent to a chain. The public log",
    log: "holds the sealed blocks, the opened ballots with each judge's name, and the weekly stamp.",
    order: "The canonical line, in this order, separated by a vertical bar:",
    line: "The line has no judge id and no judge code. The nonce is random, stored with the vote, and printed on the receipt so you can recompute the hash. Because the person is not in the line, trying names against the hash does not work.",
    hash: "The vote hash is SHA-256 of that line, as UTF-8, printed in hex. The published hash sorts those hashes, then folds them: the parent of two hashes is SHA-256 of",
    hashRest:
      ". A last hash with no partner is paired with itself. An empty week hashes the empty string. Checking the root checks that the votes were sealed. It does not name a judge.",
    close: "Anyone can recompute the hash from that line. Checking the root does not name a judge.",
  },
  pt: {
    kicker: "Segunda",
    title: "Conferir um voto",
    lead: "Um recibo de veredito é público. Qualquer pessoa pode recalcular. Nada aqui precisa de conta, e nada é enviado para uma rede. O log público",
    log: "guarda os blocos selados, as cédulas abertas com o nome de cada juiz e o carimbo semanal.",
    order: "A linha canônica, nesta ordem, separada por uma barra vertical:",
    line: "A linha não tem id de juiz nem código de juiz. O nonce é aleatório, guardado com o voto e impresso no recibo para você recalcular o hash. Como a pessoa não está na linha, testar nomes contra o hash não funciona.",
    hash: "O hash do voto é o SHA-256 dessa linha, em UTF-8, impresso em hex. O hash publicado ordena esses hashes e depois os dobra: o pai de dois hashes é o SHA-256 de",
    hashRest:
      ". Um último hash sem par fica pareado consigo mesmo. Uma semana vazia faz o hash da string vazia. Conferir a raiz confere que os votos foram selados. Isso não nomeia um juiz.",
    close: "Qualquer pessoa pode recalcular o hash a partir dessa linha. Conferir a raiz não nomeia um juiz.",
  },
} as const;

export function VerifyArticle({ locale, openings }: { locale: Locale; openings: readonly OpenedBallotRow[] }) {
  const t = COPY[locale];
  return (
    <div className="mx-auto max-w-xl px-5 py-10" data-testid="verify-page" lang={locale === "pt" ? "pt-BR" : "en"}>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/verdict" className="hover:text-ocean">
          {t.kicker}
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl leading-none">{t.title}</h1>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink/80">
        <p>
          {t.lead} (<Link href="/audit" className="text-ocean hover:underline">/audit</Link>) {t.log}
        </p>
        <p>{t.order}</p>
        <p className="break-all border border-line bg-white px-3 py-3 font-mono text-xs">
          voteId|subjectWaveId|otherWaveId|BETTER or WORSE|timestamp|nonce
        </p>
        <p>{t.line}</p>
        <p>
          {t.hash} <span className="font-mono">left|right</span>
          {t.hashRest}
        </p>
        <p>{t.close}</p>
      </div>
      <OpenedBallotList openings={openings} locale={locale} />
      <VerifyDesk locale={locale} />
    </div>
  );
}

export default async function VerifyPage() {
  const locale = await getLocale();
  const openings = await loadOpenedBallots();
  return <VerifyArticle locale={locale} openings={openings} />;
}
