import type { Locale } from "@/lib/locale-path";

/** Art. 22. The constitution's footnote marker is not part of the sentence. */
export const SUB_RANKING_HONORS_EN =
  "Every sub-ranking shows two recurring honors: its champion — the best result of the period — and its most active surfer — the most valid waves in the month. One rewards quality; the other, paddling.";

/** Art. 35. */
export const SUB_RANKING_SEAL_EN =
  "Whoever founds a sub-ranking — of a spot, a group, a company — receives a perpetual seal on it and on their profile.";

export const SUB_RANKING_HONORS_PT =
  "Todo sub-ranking mostra duas honras recorrentes: o seu campeão — o melhor resultado do período — e o seu surfista mais ativo — o maior número de ondas válidas no mês. Uma recompensa a qualidade; a outra, a remada.";

export const SUB_RANKING_SEAL_PT =
  "Quem funda um sub-ranking — de um pico, de um grupo, de uma empresa — recebe um selo perpétuo nele e no seu perfil.";

export function subRankingCopy(locale: Locale) {
  const pt = locale === "pt";
  const honors = pt ? SUB_RANKING_HONORS_PT : SUB_RANKING_HONORS_EN;
  const seal = pt ? SUB_RANKING_SEAL_PT : SUB_RANKING_SEAL_EN;
  return {
    listTitle: "Sub-rankings",
    tagTitle: "Sub-ranking",
    kicker: pt ? "Suas tags" : "Your tags",
    lead: pt
      ? `Uma hashtag que você coloca no perfil abre o próprio sub-ranking. A tag filtra o quadro mundial e renumera os atletas nele. Nada é julgado de novo. ${honors} ${seal}`
      : `A hashtag you put on your profile opens its own sub-ranking. The tag filters the world board and renumbers the athletes on it. Nothing is judged again. ${honors} ${seal}`,
    yoursHeading: pt ? "Seus sub-rankings" : "Your sub-rankings",
    emptyBefore: pt ? "Ainda não há hashtags no seu perfil. " : "No hashtags on your profile yet. ",
    emptyLink: pt ? "Adicione algumas" : "Add some",
    emptyAfter: pt ? " e cada uma vira um sub-ranking." : " and each one becomes a sub-ranking.",
    notOnYet: pt ? "Você ainda não está neste sub-ranking" : "You are not on this sub-ranking yet",
    signIn: pt ? "Entrar" : "Sign in",
    signInSee: pt
      ? "para ver os sub-rankings que as suas hashtags abrem."
      : "to see the sub-rankings your own hashtags open.",
    enterWave: pt ? "Inscrever uma onda" : "Enter a wave",
    signInOr: pt ? "ou" : "or",
    judge: pt ? "julgar" : "judge",
    signInAfter: pt ? "depois de ter uma conta." : "after you have an account.",
    allHeading: pt ? "Todos os sub-rankings" : "All sub-rankings",
    tagLead(themeName: string) {
      return pt
        ? `Este sub-ranking filtra ${themeName} e renumera os atletas que carregam a tag. Nada é julgado de novo. ${honors} ${seal}`
        : `This sub-ranking filters ${themeName} and renumbers the athletes who carry the tag. Nothing is judged again. ${honors} ${seal}`;
    },
  };
}
