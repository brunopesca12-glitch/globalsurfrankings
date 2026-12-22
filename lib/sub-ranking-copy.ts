import type { Locale } from "@/lib/locale-path";

/** Art. 22, official English. */
export const SUB_RANKING_ART22_EN =
  "Any athlete may join a sub-ranking that already exists, or found a new one. A new sub-ranking is not created under a name that already exists: the athlete joins the existing one.";

/** Art. 22, Portuguese. Faithful translation of the official English article. */
export const SUB_RANKING_ART22_PT =
  "Qualquer atleta pode entrar em um sub-ranking que já existe, ou fundar um novo. Um sub-ranking novo não é criado com um nome que já existe: o atleta entra no que já existe.";

/** Art. 35. */
export const SUB_RANKING_SEAL_EN =
  "Whoever founds a sub-ranking — of a spot, a group, a company — receives a perpetual seal on it and on their profile.";

export const SUB_RANKING_SEAL_PT =
  "Quem funda um sub-ranking — de um pico, de um grupo, de uma empresa — recebe um selo perpétuo nele e no seu perfil.";

export function subRankingCopy(locale: Locale) {
  const pt = locale === "pt";
  const joining = pt ? SUB_RANKING_ART22_PT : SUB_RANKING_ART22_EN;
  const seal = pt ? SUB_RANKING_SEAL_PT : SUB_RANKING_SEAL_EN;
  return {
    listTitle: "Sub-rankings",
    tagTitle: "Sub-ranking",
    kicker: pt ? "Suas tags" : "Your tags",
    lead: pt
      ? `Uma hashtag que você coloca no perfil abre o próprio sub-ranking. A tag filtra o ranking mundial e renumera os atletas nele. Nada é julgado de novo. ${joining} ${seal}`
      : `A hashtag you put on your profile opens its own sub-ranking. The tag filters the world board and renumbers the athletes on it. Nothing is judged again. ${joining} ${seal}`,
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
        ? `Este sub-ranking filtra ${themeName} e renumera os atletas que carregam a tag. Nada é julgado de novo. ${joining} ${seal}`
        : `This sub-ranking filters ${themeName} and renumbers the athletes who carry the tag. Nothing is judged again. ${joining} ${seal}`;
    },
  };
}
