import { ART16_EN, ART16_MINOR_PT, ART16_PT } from "@/lib/art16";

/**
 * GD-86 item 7 (Bruno 13/12 15:03): the Rules sections Surfers and Judges also carry what the Constitution says about
 * the rights and duties of each. Faithful paraphrase of the official candidate
 * (legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md, Arts. 8, 15, 16, 17, 38, 39, 40, 41), citing the articles.
 * The good-faith sentence is written as an expectation only, with no new punishment (Kai, diary 13/12 15:03).
 * New public copy: it carries the RASCUNHO tag. Art. 16 is quoted literally (EN approved text; PT official text,
 * legal/ART16_PT_OFICIAL_2026-12-12.md), so it carries no tag (Kai 12/12 16:58).
 */

function Expectation({ children }: { children: string }) {
  return (
    <p
      data-testid="good-faith-expectation"
      className="mt-4 border-l-4 border-gold bg-[#fff4d6]/40 px-4 py-3 font-semibold leading-relaxed text-ink"
    >
      {children}
    </p>
  );
}

function Heading({ children }: { children: string }) {
  return <h3 className="mt-10 font-serif text-2xl">{children}</h3>;
}

export function SurferRights({ locale }: { locale: "en" | "pt" }) {
  if (locale === "pt") {
    return (
      <div data-testid="surfer-rights">
        <Heading>Direitos e deveres do surfista na Constituição</Heading>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <strong>A declaração (Art. 8).</strong> A inscrição é gratuita e continuará gratuita. Nenhum documento é
            exigido para enviar uma onda. A cada envio, o atleta declara, marcando uma caixa, que é o surfista que surfa
            a onda, que tem os direitos sobre as imagens e que a onda foi surfada na temporada corrente. Uma declaração falsa, quando verificada, anula a onda e seus pontos, e o atleta é
            banido da plataforma por um ano.
          </p>
          <p>
            <strong>Fraude de onda (Art. 38).</strong> Uma declaração falsa nos termos do Art. 8 — enviar como sua a onda
            de outra pessoa, uma onda de temporada anterior, uma onda editada, acelerada, gerada
            ou alterada por qualquer meio, ou enviada sem direito — anula a onda e seus pontos, e o atleta é banido da
            plataforma por um ano.
            Reeditar de propósito uma onda que já foi inscrita — recortando, cortando, mudando a velocidade, as cores
            ou o grão, espelhando ou alterando de qualquer outro modo — e enviá-la de novo para passar pela detecção
            de ondas repetidas é fraude de onda. Se a mesma onda for encontrada de novo, pela verificação automática
            ou por revisão manual, a onda e os seus pontos são anulados e o atleta é banido da plataforma por um ano,
            pelo rito do Art. 41.
            Tentar contornar as verificações da plataforma está sujeito a penalidade, inclusive enviar duas ou mais
            ondas no mesmo arquivo, e pode levar ao mesmo banimento da plataforma por um ano, pelo rito do Art. 41.
          </p>
          <p>
            <strong>Várias contas (Art. 40).</strong> Mais de uma conta por pessoa: todas são banidas.
          </p>
          <p>
            <strong>Rito de defesa (Art. 41).</strong> Toda penalidade segue o rito: revisão do Keeper, revisão por um
            colégio e decisão publicada no registro, com o direito do acusado a uma defesa por escrito. Uma penalidade
            sem registro público é nula.
          </p>
        </div>
        <Expectation>Esperamos boa-fé e nenhum favorecimento de amigos.</Expectation>
      </div>
    );
  }
  return (
    <div data-testid="surfer-rights">
      <Heading>Surfers&apos; rights and duties in the Constitution</Heading>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
        <p>
          <strong>The declaration (Art. 8).</strong> Entry is free and will remain free. No document is required to
          submit a wave. With each submission the athlete declares, by ticking a box, that they are the surfer riding
          the wave, that they hold the rights to the footage, and that the wave was ridden during the current season. A false declaration, whenever verified, voids the wave and its points, and
          the athlete is banned from the platform for one year.
        </p>
        <p>
          <strong>Wave fraud (Art. 38).</strong> A false declaration under Art. 8 — sending someone else&apos;s wave as
          your own, a wave from a previous season, a wave edited, sped up, generated or
          altered by any means, or submitted without right — voids the wave and its points, and the athlete is banned
          from the platform for one year.
          Deliberately re-editing a wave that has already been entered — cropping, trimming, changing its speed,
          colors or grain, mirroring it, or altering it by any other means — and submitting it again to get past the
          duplicate check is wave fraud. If the same wave is found again, by the automated check or by manual review,
          the wave and its points are voided and the athlete is banned from the platform for one year, under the due
          process of Art. 41.
          Trying to circumvent the platform&apos;s checks is subject to penalty, including submitting two or more waves
          in the same file, and can lead to the same ban from the platform for one year, under the rite of Art. 41.
        </p>
        <p>
          <strong>Multiple accounts (Art. 40).</strong> More than one account per person: all of them banned.
        </p>
        <p>
          <strong>Defence procedure (Art. 41).</strong> Every penalty follows the rite: the Keeper&apos;s review, review
          by a college, and a decision published on the record, with the accused&apos;s right to one written defense. A
          penalty without a public record is void.
        </p>
      </div>
      <Expectation>We expect good faith and no favouring of friends.</Expectation>
    </div>
  );
}

export function JudgeRights({ locale }: { locale: "en" | "pt" }) {
  if (locale === "pt") {
    return (
      <div data-testid="judge-rights">
        <Heading>Direitos e deveres do juiz na Constituição</Heading>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <strong>Julgar para ser julgado (Art. 17).</strong> Para ser julgado, você precisa julgar. Cada 3 ondas de
            outros atletas que um atleta coloca durante a temporada valem 1 crédito de envio, acumulado ao longo da
            temporada. Uma onda enviada só entra na pilha quando está coberta por um crédito. Se não houver outra onda
            que o atleta possa julgar, a onda enviada é liberada sem espera. Se houver menos de 3 dessas ondas, o dever
            cai para o número disponível. Uma onda é classificada quando pelo menos 3 juízes distintos a colocaram.
          </p>
          <p>
            <strong>Ninguém julga o próprio ranking (Art. 15).</strong> Um atleta não julga o ranking em que compete — a
            modalidade e a divisão em que enviou uma onda. Todo o resto ele pode e deve julgar: a mesma modalidade em
            outras divisões e todas as outras modalidades. A restrição vale pelo resto da temporada. O juiz julga o que
            aparece na sua tela e não recusa, não declina nem se abstém de uma comparação.
          </p>
          <p>
            <strong>Vínculos (Art. 15).</strong> A plataforma bloqueia apenas o que pode saber: um juiz nunca vê a
            própria onda nem a modalidade e a divisão em que se inscreveu. Ela não conhece vínculos de parentesco, de
            patrocínio ou de emprego. O juiz declara qualquer vínculo desse tipo — filho ou tutelado, cônjuge ou parente
            próximo, ou vínculo de patrocínio, emprego ou representação com o atleta — à plataforma antes de julgar.
            Julgar a onda de alguém com quem se tem esse vínculo, sem declará-lo, significa banimento da plataforma,
            pelo rito do Art. 41.
          </p>
          <p>
            <strong>Conluio no julgamento (Art. 39).</strong> Padrões coordenados de cédulas detectados
            estatisticamente anulam as cédulas envolvidas e suspendem os juízes do julgamento; a reincidência os exclui
            do julgamento em definitivo.
          </p>
          <p>
            <strong>A cédula é aberta no encerramento (Art. 16).</strong> {ART16_PT} {ART16_MINOR_PT}
          </p>
        </div>
        <Expectation>Esperamos boa-fé e nenhum favorecimento de amigos.</Expectation>
      </div>
    );
  }
  return (
    <div data-testid="judge-rights">
      <Heading>Judges&apos; rights and duties in the Constitution</Heading>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
        <p>
          <strong>Judge to be judged (Art. 17).</strong> To be judged, you must judge. Every 3 waves of other athletes an athlete places during the season earns 1 submission credit, banked across the season. A submitted wave enters the pile only once covered by a credit. If there is no other wave the athlete is allowed to judge, the submitted wave is released without waiting. If fewer than 3 such waves are available, the duty drops to the number available. A wave is ranked once at least 3 different judges have placed it.
        </p>
        <p>
          <strong>No one judges their own ranking (Art. 15).</strong> An athlete does not judge the ranking they compete
          in — the modality and division in which they have submitted a wave. Everything else they can and should judge:
          the same modality in other divisions, and every other modality. The bar runs for the remainder of the season.
          The judge judges what is presented on their screen. If the judge knows the surfer or has a conflict of interest, the judge uses I know this surfer / conflict of interest and skips that wave.
        </p>
        <p>
          <strong>Ties (Art. 15).</strong> The platform blocks only what it can know: a judge never sees their own wave
          or the modality and division they have entered. It does not know family, sponsorship or employment ties. The
          judge declares any such tie — a child or ward, a spouse or close relative, or a sponsorship, employment or
          representation tie with the athlete — to the platform before judging. Judging the wave of someone with such a
          tie, without declaring it, means a ban from the platform, under the rite of Art. 41.
        </p>
        <p>
          <strong>Judging collusion (Art. 39).</strong> Coordinated ballot patterns detected statistically void the
          ballots involved and suspend the judges from judging; a repeat offense excludes them from judging
          permanently.
        </p>
        <p>
          <strong>The ballot is opened at close (Art. 16).</strong> {ART16_EN}
        </p>
      </div>
      <Expectation>We expect good faith and no favouring of friends.</Expectation>
    </div>
  );
}
