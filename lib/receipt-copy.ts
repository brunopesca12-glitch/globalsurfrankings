import type { Locale } from "@/lib/locale-path";

/**
 * Visible copy on the verdict receipt. English stays the existing wording.
 * Portuguese is Brazilian, and it does not use the words the public pages refuse.
 */
export function receiptCopy(locale: Locale) {
  const pt = locale === "pt";
  return {
    titleReceipt: pt ? "Recibo do veredito" : "Verdict receipt",
    titlePrivate: pt ? "Ranqueada em privado" : "Ranked privately",
    kicker: pt ? "Recibo do veredito" : "Verdict receipt",
    unnamed: pt
      ? "O surfista fica sem nome até a segunda ranquear a onda."
      : "The surfer stays unnamed until Monday ranks the wave.",
    notRanked: pt ? "não ranqueada" : "not ranked",
    rankedLead: pt
      ? "Cada juiz insere uma onda nova na própria lista. O veredito é publicado na segunda às 12:00 UTC−03. As cédulas ficam seladas durante a semana; quando o julgamento fecha, a cédula final de cada juiz é aberta no log público."
      : "Each judge inserts one new wave into their own list. The verdict is published on Monday at 12:00 UTC−03. Ballots stay sealed during the week; when judging closes, each judge's final ballot is opened in the public log.",
    judgesHeading: pt ? "Juízes que colocaram esta onda" : "Judges who placed this wave",
    judgesBody: pt
      ? "Cada juiz insere uma onda nova na própria lista. Um juiz conta uma vez. Abaixo disso, a onda não é ranqueada e passa para a próxima segunda. O veredito é publicado na segunda às 12:00 UTC−03."
      : "Each judge inserts one new wave into their own list. A judge counts once. Short of that, the wave is not ranked and rolls to the next Monday. The verdict is published on Monday at 12:00 UTC−03.",
    whoHeading: pt ? "Quem colocou" : "Who placed it",
    whoBody: pt
      ? "As cédulas ficam seladas durante a semana. Quando o julgamento fecha, a cédula final de cada juiz é aberta no log público, com o nome do juiz."
      : "Ballots are sealed during the week. When judging closes, each judge's final ballot is opened in the public log under the judge's name.",
    noVotes: pt ? "Ainda não há votos registrados nesta onda." : "No committed votes on this wave yet.",
    counted: pt ? "Contou." : "Counted.",
    notCounted: pt ? "Não contou." : "Not counted.",
    outlier: pt ? " Fora da colocação." : " Outlier on the place.",
    whereHeading: pt ? "Onde os juízes colocaram" : "Where judges placed it",
    noMarks: pt ? "Ainda sem marcas de confiança." : "No confidence marks yet.",
    marks: (confident: number, unsure: number, marked: number) =>
      pt
        ? `${confident} com confiança, ${unsure} em dúvida, de ${marked} marcas.`
        : `${confident} confident, ${unsure} unsure, of ${marked} marks.`,
    agreed: (agree: number, total: number) => (pt ? `${agree}/${total} concordaram` : `${agree}/${total} agreed`),
    eachInserts: pt ? "Cada juiz insere a onda na própria lista." : "Each judge inserts the wave into their own list.",
    split: pt ? " Dividida." : " Split.",
    hashesHeading: pt ? "Conferir os hashes" : "Check the hashes",
    hashesLead: pt
      ? "Cada voto é o SHA-256 de uma linha: id do voto, a onda em julgamento, a outra onda, a escolha, a hora e um nonce, separados por"
      : "Each vote is SHA-256 of one line: vote id, the subject wave, the other wave, the choice, the time, and a nonce, separated by",
    hashesMid: pt
      ? ". A linha não tem id de juiz nem código de juiz. O hash publicado é uma árvore de Merkle desses hashes, ordenados, pai"
      : ". The line has no judge id and no judge code. The published hash is a Merkle tree of those hashes, sorted, parent",
    hashesAfterParent: pt ? ", folha ímpar pareada consigo mesma." : ", odd leaf paired with itself.",
    verifyLink: pt ? "Conferir uma linha" : "Verify a line",
    hashesTail: pt ? ". Nada está ancorado ainda." : ". Nothing is anchored yet.",
    noRoot: pt ? "A segunda ainda não publicou uma raiz para estes votos." : "Monday has not published a root for these votes yet.",
    votes: (count: number) => (pt ? (count === 1 ? "voto" : "votos") : count === 1 ? "vote" : "votes"),
    higher: pt ? "Mais alta" : "Higher",
    lower: pt ? "Mais baixa" : "Lower",
    confident: pt ? "Com confiança" : "Confident",
    unsure: pt ? "Em dúvida" : "Unsure",
    insideHash: pt ? "Dentro do hash publicado." : "Inside the published hash.",
    waitingHash: pt ? "À espera do hash publicado." : "Waiting for the published hash.",
    sealedBallot: pt ? "Cédula selada" : "Sealed ballot",
    judgeRemoved: pt ? "Juiz (conta removida)" : "Judge (account removed)",
  };
}
