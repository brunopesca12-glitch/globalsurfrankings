import { UPLOAD_RULES } from "@/lib/constitution";
import { JUDGING_RULE_PT } from "@/lib/desktop-ux";
import { OfficialConstitution } from "@/components/OfficialConstitution";
import { JudgeRights, SurferRights } from "@/components/RulesRights";
import { ART16_PT } from "@/lib/art16";
import Link from "next/link";
import { SponsorsPitch } from "@/components/SponsorsPitch";
import { AboutManifesto } from "@/components/AboutManifesto";
import { HowItWorksDemo, HowItWorksLayers } from "@/components/HowItWorksLayers";
import type { SponsorSample } from "@/lib/sponsor-samples";
import { BIG_WAVE_NOTE_PT } from "@/lib/big-wave";
import { THEMES } from "@/lib/catalogue";
import { WAVES_PER_MODALITY_PER_ISO_WEEK } from "@/lib/constitution";
import { GUARDIAN_ACCEPT_TTL_MS } from "@/lib/guardian";
import { SEASON_COUNTING_WEEKS } from "@/lib/season-rank";
import { mondayCount, SEASON_ONE } from "@/lib/seasons";
import { MAX_VIDEO_BYTES } from "@/lib/video-bytes";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { SUBRANKING_REMOVAL_FAQ_PT_A, SUBRANKING_REMOVAL_FAQ_PT_Q, SUBRANKING_REMOVAL_RULES_PT } from "@/lib/subranking-removal-copy";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;

function longDatePt(iso: string): string {
  const day = Number(iso.slice(8, 10));
  const month = MONTHS[Number(iso.slice(5, 7)) - 1];
  return `${day === 1 ? "1º" : String(day)} de ${month} de ${iso.slice(0, 4)}`;
}

const seasonRange = `${longDatePt(SEASON_ONE.startsOn).replace(/ de \d{4}$/, "")} a ${longDatePt(SEASON_ONE.endsOn)}`;
const week = "as inscrições fecham na sexta às 23:59 (UTC). Uma onda enviada depois disso entra na semana seguinte. O julgamento fecha no domingo às 23:59 (UTC)";
const clock = "12:00 (UTC)";
const free = "A inscrição é gratuita.";
const modality =
  "Uma modalidade é cada campeonato julgado à parte, com o próprio ranking e os próprios pontos. As dezessete modalidades são Tube, Tube of Consequence, Step-Off Tube, Frontside Lines, Big Frontside Lines, Backside Lines, Big Backside Lines, Beach Break, Overhead Beach Break, Small Beach Break, Aerial, Big Wave Paddle-In, Big Wave Tow-In, Pool Tube, Pool Frontside Lines, Pool Backside Lines e Pool Aerial.";
const camera = "Exigimos o arquivo original da câmera, cortado só no início e no fim da onda, sem nenhuma edição dentro da onda.";

function Nav() {
  return (
    <nav className="mt-12 flex flex-wrap gap-4 text-sm">
      <Link href="/pt/terms">Termos</Link>
      <Link href="/pt/privacy">Privacidade</Link>
      <Link href="/pt/rules">Regras</Link>
      <Link href="/pt/faq">Perguntas</Link>
    </nav>
  );
}

export function PtHome({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <h1 className="font-serif text-4xl leading-tight md:text-6xl">A GSR é o ranking mundial semanal do surfe por envio de vídeo.</h1>
      <p className="mt-6 text-lg leading-relaxed text-ink/80">
        Para surfistas a partir de 13 anos, em qualquer praia ou piscina de ondas. A Season One vai de {seasonRange}:
        entrar e enviar a onda é gratuito.
      </p>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Três portas</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Surfista</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">Envie sua melhor onda a cada semana, uma por modalidade.</p>
            <Link href={signedIn ? "/pt/enter" : "/pt/sign-up"} className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Enviar sua onda
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Juiz</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Cada juiz coloca uma onda nova na própria lista.
            </p>
            <Link href="/pt/judges" className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Juízes
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Patrocinador</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              A Season One abre sem patrocinador. Apresentador fundador é o nome da apresentação da GSR.
            </p>
            <Link href="/pt/sponsors" className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Conhecer o Apresentador fundador
            </Link>
          </article>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Como funciona</h2>
        <ol className="mt-4 list-decimal space-y-4 pl-5 leading-relaxed text-ink/80">
          <li>
            <span className="font-medium text-ink">Você envia uma onda.</span> Envie sua melhor onda a cada semana, uma
            por modalidade. A semana corre {week}. O arquivo é o que a câmera viu — cortado só no início e no fim da onda, sem edição dentro da onda, sem música, sem letra
            na tela. A mesma onda não pode entrar em duas modalidades. {camera}
          </li>
          <li>
            <span className="font-medium text-ink">Cada juiz coloca uma onda nova na própria lista.</span> O juiz não vê o nome do surfista e
            não julga a própria onda.
          </li>
          <li>
            <span className="font-medium text-ink">Toda segunda às {clock}, o ranking é publicado.</span> Esse é o
            veredito da semana, em cada modalidade e em cada divisão.
          </li>
          <li>
            <span className="font-medium text-ink">Os dez melhores resultados da temporada fazem o ranking.</span> Uma
            semana ruim não pune. Quando a temporada fecha, em {longDatePt(SEASON_ONE.endsOn)}, os títulos da Season
            One são entregues.
          </li>
        </ol>
      </section>
      <p className="mt-12 border border-line bg-foam px-4 py-4 text-lg leading-relaxed">
        A semana corre {week}. Os rankings saem toda segunda às {clock}.
      </p>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">
          Sete modalidades, seis divisões, masculinas e femininas
          </h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          A Season One tem sete modalidades. Cada uma é o próprio campeonato, toda semana. {modality}
        </p>
        <ul className="mt-4 space-y-3 leading-relaxed text-ink/80">
          {THEMES.map((theme) => (
            <li key={theme.slug}>
              <Link href={`/board/${theme.slug}`} className="text-ocean hover:underline">
                {theme.namePt}
              </Link>
              {theme.slug === "big-wave-paddle-in" ? (
                <span>
                  : a maior onda remada, só por remada, sem reboque, em todas as suas divisões, só para surfistas de 18 anos
                  ou mais.
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-4 leading-relaxed text-ink/80">
          Cada modalidade tem seis divisões, masculinas e femininas: Open, Masters 40+, 50+, 60+, sub-18 e sub-15.
          Open é para todos. Masters 40+, 50+ e 60+ são por idade mínima, sem limite máximo, e o atleta pode entrar
          em qualquer uma delas cuja idade mínima já alcançou, e escolhe. Sub-15 é para atletas de 13 e 14 anos, e
          sub-18 para atletas de 13 a 17 anos; Open continua aberto a eles. Vale a idade do atleta na data da onda.
          Maior Onda Remada é aberta só a atletas de 18 anos ou mais, então sub-18 e sub-15 não se aplicam ali.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Founding Season e idade</h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Quem cria um perfil na Season One receberá o selo Founding Season. Ele pertence à temporada fundadora: não pode
          ser transferido e não será emitido depois que a temporada fecha.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          A idade mínima na plataforma é 13 anos. De 13 a 17, a entrada só acontece com o aceite do responsável, e o
          perfil é protegido e privado por padrão. Menores de 13 não abrem conta na Season One. Maior Onda Remada é
          aberta só para surfistas de 18 anos ou mais.
        </p>
      </section>
      <section id="list" className="mt-12 scroll-mt-24 border-t border-line pt-10">
        <h2 className="font-serif text-3xl">Enquanto isso, coloque uma onda na lista.</h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink/80">
          Cada juiz coloca uma onda nova na própria lista. Você pode experimentar a lista mesmo antes de criar um perfil.
        </p>
      </section>
    </article>
  );
}

export function PtSponsors({ samples = [] }: { samples?: SponsorSample[] }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Patrocinadores</h1>
      <SponsorsPitch locale="pt" samples={samples} />
      <section className="mt-16 border-t border-line pt-10" data-testid="sponsors-details">
        <h2 className="font-serif text-3xl">Os detalhes</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            A GSR é o ranking mundial semanal do surfe por envio de vídeo. A partir dos 13 anos, um surfista entra de
            graça, com o filme de uma onda. De 13 a 17, só com o aceite do responsável, e o perfil é protegido e
            privado por padrão. Menores de 13 não abrem conta na Season One. Maior Onda Remada é aberta só para
            surfistas de 18 anos ou mais. Cada juiz coloca uma onda nova na própria lista. Envie sua melhor onda a cada semana, uma por
            modalidade. {modality} A semana corre e {week}. Os rankings saem toda segunda às {clock}.
          </p>
          <p>
            A Season One vai de {seasonRange}. É a primeira temporada da liga: mundial, gratuita.
          </p>
          <p>A Season One não tem patrocinador. Esta página não é uma oferta e não cria compromisso de nenhuma das partes. Não há preço, posicionamento nem exclusividade.
          </p>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">O que é o Apresentador fundador</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            O Apresentador fundador apresenta o Global Surf Rankings. Quem ocupa esse lugar não é dono da liga, do nome, da
            plataforma nem da propriedade intelectual.
          </p>
          <p>Nenhum Apresentador fundador foi escolhido; esta página descreve o papel. Não há lista de preço.</p>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">O que um Apresentador fundador recebe</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            <span className="font-medium text-ink">O selo.</span> Global Surf Rankings apresentado por Apresentador fundador.
          </p>
          <p>
            <span className="font-medium text-ink">A visibilidade.</span> Essa assinatura acompanha a liga nas sete
            modalidades, <Link href="/pt/rules" className="text-ocean hover:underline">nas divisões</Link>, na coroa de World&apos;s Best Surfer, no ranking de segunda e na
            apresentação do site.
            </p>
          <p>
            Um patrocinador não recebe dados de cadastro nem de atletas. Esses dados não são um benefício comercial
            para nenhum patrocinador. A filmagem da onda continua do atleta; a liga não concede a um
            patrocinador uma licença avulsa de publicidade sobre a imagem de um atleta.
          </p>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">O público</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            O público da GSR são as pessoas que surfam, as pessoas que julgam e as pessoas que acompanham o ranking de
            segunda. A Season One é a primeira temporada: ainda não há números de inscritos, visitas ou alcance para
            publicar, e esta página não mostra nenhum.
          </p>
          <p>Quem entra na Season One receberá o selo Temporada Fundadora. É a temporada fundadora do ranking.</p>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Como falar com a gente</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Parcerias:{" "}
          <a className="inline-flex min-h-11 items-center text-ocean hover:underline" href="mailto:partnerships@gsr.surf">
            partnerships@gsr.surf
          </a>
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          Para manifestar interesse, escreva para{" "}
          <a className="inline-flex min-h-11 items-center text-ocean hover:underline" href="mailto:partnerships@gsr.surf">
            partnerships@gsr.surf
          </a>
          . Isso não é uma oferta nem cria compromisso de
          nenhuma das partes.
        </p>
      </section>
      <Nav />
    </article>
  );
}

/**
 * The former /pt/judges page text, shown inside /pt/rules as the Juízes section (GD-86 item 4, Bruno 13/12 11:00).
 */
export function PtJudges() {
  return (
    <>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">Julgamento na GSR</p>
      <section className="mt-8 md:mt-10">
        <h3 className="font-serif text-2xl">O que um juiz da GSR faz</h3>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>{ART16_PT}</p>
          <p>Você coloca cada onda nova na sua lista, sem ver o nome, e cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada. O julgamento fecha no domingo às 23:59 (UTC).</p>
          <p>O ranking sai toda segunda às 12:00 (UTC).</p>
        </div>
      </section>
      <section className="mt-8 md:mt-12">
        <h3 className="font-serif text-2xl">Como funciona o julgamento</h3>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>Cada juiz coloca uma onda nova na própria lista, sem ver o nome.</p>
          <p>
            Julgar faz parte de participar. Cada 3 julgamentos valem 1 envio, acumulados ao longo da temporada: cada onda enviada usa 1 crédito e fica retida, fora do veredito semanal, enquanto você não tiver nenhum. Se ainda não houver outras ondas que você possa julgar, sua onda é liberada sem esperar. Para entrar no veredito de segunda, termine essas colocações até domingo às 23:59 (UTC).
          </p>
          <p>Uma colocação pode ser alterada até domingo às 23:59 (UTC). Depois disso, ela fica definitiva.</p>
        </div>
      </section>
      <section className="mt-12">
        <h3 className="font-serif text-2xl">O que se espera</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink/80">
          <li>Não dê um número a uma onda.</li>
          <li>{JUDGING_RULE_PT}</li>
          <li>Julgue de forma independente. O lugar da onda vem do que está no filme, não de quem surfa.</li>
          <li>O veredito é publicado na segunda às {clock}.</li>
          <li>
            Declare os vínculos que você conhece. Escreva para privacy@gsr.surf com o assunto &apos;Ties&apos;. O sistema não confere vínculos de parentesco ou de patrocínio por você, então declare-os antes de julgar. Você julga o que lhe é apresentado e não se recusa.
          </li>
        </ul>
      </section>
      <section className="mt-12">
        <h3 className="font-serif text-2xl">Independência e conflitos de interesse</h3>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>
            Um juiz é independente. A nota do juiz vem de quão perto a lista dele fica do resultado de segunda e das ondas de resposta conhecida que ele coloca na lista — nunca do sentido de uma só colocação.
          </p>
          <p>O sistema nunca mostra a você uma onda sua, nem uma onda da combinação exata de modalidade e divisão em que você se inscreveu nesta temporada — você pode julgar todas as outras combinações. Ele não confere vínculos de parentesco ou de patrocínio. Declare a privacy@gsr.surf, com o assunto &apos;Ties&apos;, o vínculo com filho ou tutelado, cônjuge ou parente próximo, ou com quem tem com você patrocínio, emprego ou representação. Julgar a onda de alguém com quem você tem esse vínculo, sem declarar, significa banimento. Você julga o que lhe é apresentado e não se recusa.</p>
        </div>
      </section>
      <Nav />
    </>
  );
}

/**
 * The former /pt/surfers page text, shown inside /pt/rules as the Surfistas section (GD-86 item 4, Bruno 13/12 11:00).
 */
export function PtSurfers() {
  const maxMb = MAX_VIDEO_BYTES / (1024 * 1024);
  const acceptDays = GUARDIAN_ACCEPT_TTL_MS / (24 * 60 * 60 * 1000);
  return (
    <>
      <p className="mt-3 text-xs uppercase tracking-[0.22em] text-gold">Como inscrever</p>
      <p className="mt-4 leading-relaxed text-ink/80">
        Crie uma conta e envie sua melhor onda a cada semana, uma por modalidade. Os seus melhores{" "}
        {SEASON_COUNTING_WEEKS} semanas contam. {free} {modality}
      </p>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Como inscrever</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed text-ink/80">
          <li>
            <Link href="/pt/sign-up">Crie a conta</Link>. Uma pessoa, uma conta. Você informa apelido, e-mail, senha e
            data de nascimento.
          </li>
          <li>
            A partir dos 18 anos você também escolhe masculino ou feminino e um país. De 13 a 17, primeiro informa o
            e-mail de um pai, mãe ou responsável. Veja as regras de idade abaixo.
          </li>
          <li>Entre e abra Inscrever uma onda. Envie o arquivo original de vídeo. Um link não é uma inscrição.</li>
        </ol>
        <p className="mt-3 leading-relaxed text-ink/80">
          A inscrição no oceano e na piscina é gratuita. Não se acumula uma semana que você pula.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">A onda</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          Uma onda crua. Envie sua melhor onda a cada semana, uma por modalidade. A semana corre {week}.
          O limite é {WAVES_PER_MODALITY_PER_ISO_WEEK} onda por modalidade nessa semana. {camera} MP4, WebM ou MOV, até{" "}
          {maxMb} MB. O mesmo arquivo não pode ser inscrito duas vezes, nem numa segunda modalidade, inclusive uma cópia
          salva de novo, cortada ou recortada.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          Você é o surfista na onda e confirma que é dono das imagens ou tem o direito de enviá-las. A onda foi surfada na temporada corrente. Um vídeo antigo da mesma onda é evidência de que a onda não é da temporada corrente. Uma declaração falsa anula a onda e os seus pontos e leva a um banimento de um ano. Se o arquivo não tiver data de captura, a onda ainda entra no julgamento com essa declaração. Um arquivo cuja data de captura caia fora da temporada corrente é recusado automaticamente. O clipe tem de caber na modalidade. Pontos de antes da Season One não entram na Season One.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">O que conta</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          Os pontos semanais são os daquela modalidade naquela semana ({week}). O ranking da temporada é a
          soma dos seus melhores {SEASON_COUNTING_WEEKS} pontos semanais nessa modalidade e divisão. Uma semana de
          outra modalidade não entra. Pontos de antes da Season One não entram. A classificação atualiza toda segunda.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Divisões</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          A idade da divisão é a idade na data da onda. Cada modalidade tem seis divisões, masculinas e femininas:
          Open, Masters 40+, 50+, 60+, sub-18 e sub-15. Open é para todos. Masters 40+, 50+ e 60+ são por idade
          mínima, sem limite máximo: você pode entrar em qualquer uma delas cuja idade mínima já alcançou, e você
          escolhe. Sub-15 é para atletas de 13 e 14 anos, e sub-18 para atletas de 13 a 17 anos; Open continua aberto
          a eles. Maior Onda Remada é aberta só a atletas de 18 anos ou mais. Você não pode mudar a data
          de nascimento. Um erro pode ser corrigido. A data não é publicada.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Idade e responsável</h3>
        <p className="mt-3 leading-relaxed text-ink/80">Menores de 13 não criam conta. Nenhuma conta é guardada.</p>
        <p className="mt-3 leading-relaxed text-ink/80">
          De 13 a 17, você informa o e-mail de um pai, mãe ou responsável, diferente do seu. Enviamos um link para o
          responsável aceitar os termos por você e um link para apagar a conta. O link de aceite expira em {acceptDays}{" "}
          dias e funciona uma vez. Até o aceite, você pode entrar e ver uma página de espera. Não pode inscrever uma
          onda, não tem perfil público e não está em um ranking. A caixa que você marca no cadastro é um reconhecimento,
          não o seu aceite dos termos.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          Depois do aceite, e enquanto tiver menos de 18 anos, as ondas podem ser julgadas. O nome no ranking é o
          apelido, nunca um nome civil. Não há vídeo público nem imagem pública por padrão, nem perfil público. Você
          não pode seguir nem ser seguido. No 18º aniversário o perfil e os vídeos ficam privados até você optar. O
          responsável pode revogar o aceite ou apagar a conta pelo link no e-mail. Toda onda enviada passa por uma
          checagem técnica automática dos rankings do arquivo, inclusive ondas de surfistas com menos de 18 anos.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam
          ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros
          menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Maior Onda Remada</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          {BIG_WAVE_NOTE_PT} Uma conta mais nova não pode escolhê-la nem inscrever uma onda nela. Não há uma segunda
          modalidade de Maior Onda Remada.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Nome e identidade</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          O apelido é o nome nos rankings. Um pseudônimo é permitido. Não pedimos nome civil. Não pedimos documento de
          identidade para criar a conta ou para inscrever uma onda. Não há checagem de identidade para entrar. Se houver prêmio, a identidade é verificada só então, nos termos do Art. 31.
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Vereditos</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          O veredito sai toda segunda às {clock}. Cada juiz coloca uma onda nova na própria lista. Julgar faz parte de participar. Cada 3 julgamentos valem 1 envio, acumulados ao longo da temporada: cada onda enviada usa 1 crédito e fica retida, fora do veredito semanal, enquanto você não tiver nenhum. Se não houver outras ondas para julgar agora, sua onda é liberada. Para entrar no veredito de segunda, termine essas colocações até domingo às 23:59 (UTC).
        </p>
      </section>
      <section className="mt-10">
        <h3 className="font-serif text-2xl">Recibos</h3>
        <p className="mt-3 leading-relaxed text-ink/80">
          Uma onda classificada tem um recibo público. Ele mostra o lugar, o nome de cada juiz depois do fechamento do julgamento, onde a onda ficou na lista de cada juiz e hashes que qualquer pessoa pode recalcular. Durante a semana, as cédulas ficam seladas. Quando o julgamento se encerra, a cédula final de cada juiz é aberta no log público sob o nome desse juiz (
          <Link href="/audit" className="text-ocean hover:underline">/audit</Link>
          ). Você pode conferir um hash publicado na página de verificação. O nome do surfista
          fica fora do recibo até a onda ser classificada. O vídeo de um menor não é público.
        </p>
      </section>
      <Nav />
    </>
  );
}

export function PtRules() {
  const weeks = mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn);
  return (
    <article className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Protocolo</p>
      <h1 className="mt-2 font-serif text-5xl">As regras se executam sozinhas.</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">
        A GSR conduz a competição em público. Surfistas enviam ondas. Cada juiz coloca uma onda nova na própria lista. Toda segunda às {clock}{" "}
        os lugares são publicados. O ranking é pontos da temporada e situação no ranking. {free}
      </p>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Season One</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {longDatePt(SEASON_ONE.startsOn)} a {longDatePt(SEASON_ONE.endsOn)}. Dezessete modalidades, cada uma com seis
          divisões, masculinas e femininas: Open, Masters 40+, 50+, 60+, sub-18 e sub-15.{" "}
          {modality} Cada modalidade é a própria disputa semanal e
          corre {weeks} campeonatos semanais. Uma onda por semana em cada modalidade. Maior Onda Remada abre a partir
          dos 18 anos. Os dez melhores pontos semanais nessa modalidade decidem a temporada. Os campeões são
          coroados depois de {longDatePt(SEASON_ONE.endsOn)}.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          {THEMES.map((theme) => (
            <li key={theme.slug}>{theme.namePt}</li>
          ))}
        </ol>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Ondas originais</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          {camera} A onda tem que estar filmada do início ao fim. Um clipe que mostra só um trecho da onda não pode ser aprovado. Uma onda por
          semana em cada modalidade, inclusive as de piscina. O mesmo arquivo não pode entrar em duas modalidades. Um
          arquivo que coincida com um envio anterior é recusado, inclusive uma cópia salva de novo, cortada ou
          recortada. Reeditar uma onda que já foi inscrita — recortando, cortando ou alterando de qualquer forma — e enviá-la de novo para passar pela detecção de ondas repetidas não é permitido. Se isso for detectado, pela verificação automática ou por revisão manual, a onda e os seus pontos são anulados e a conta é banida por um ano. Cada modalidade tem uma forma: um envio de piscina fica em uma modalidade de piscina, uma onda de oceano não;
          uma linha de frontside fica em Linhas de Frontside; uma linha de backside fica em Linhas de Backside; um
          aéreo precisa de um aéreo; um tubo precisa de um tubo; Maior Onda Remada é só por remada, sem reboque, e é
          julgada pela maior onda remada por surfistas de 18 anos ou mais; uma performance de onda pequena permanece
          pequena. Quem está autenticado pode denunciar uma onda que não é da temporada corrente. Os envios têm de ser filmagem original e da temporada corrente.
          Um vídeo antigo da mesma onda é evidência de que a onda não é da temporada corrente. Uma declaração falsa anula a onda e os seus pontos e leva a um banimento de um ano. Se o arquivo não tiver data de captura, a onda ainda entra no julgamento com essa declaração. Um arquivo cuja data de captura caia fora da temporada corrente é recusado automaticamente.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">{UPLOAD_RULES.waterOnly.pt}</p>
        <p className="mt-3 leading-relaxed text-ink/80">{UPLOAD_RULES.bystanders.pt}</p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Lugar, depois pontos</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Uma onda não recebe uma nota. Cada juiz coloca uma onda nova na própria lista. O veredito é publicado na segunda às {clock}. Uma colocação pode ser alterada até domingo às 23:59 (UTC). Depois disso, ela fica definitiva. {JUDGING_RULE_PT} O sistema nunca mostra a você uma onda sua, nem uma onda da combinação exata de modalidade e divisão em que você se inscreveu nesta temporada — você pode julgar todas as outras combinações. Ele não confere vínculos de parentesco ou de patrocínio. Declare a privacy@gsr.surf, com o assunto &apos;Ties&apos;, o vínculo com filho ou tutelado, cônjuge ou parente próximo, ou com quem tem com você patrocínio, emprego ou representação. Você julga o que lhe é apresentado e não se recusa. A tela não mostra o surfista.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Como contestar um resultado</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
          <p>O veredito de segunda fica nos lugares que os juízes salvaram. Não cabe recurso contra um lugar porque você discorda de onde uma onda ficou na lista de um juiz. Essa decisão permanece.</p>
          <p>O que você pode suscitar é uma questão de integridade: uma onda de temporada anterior, uma onda editada, acelerada, gerada ou alterada, ou inscrita sem o direito de inscrevê-la, ou mais de uma conta para a mesma pessoa.</p>
          <p>Quem está autenticado pode denunciar uma onda que não é da temporada corrente, na página da onda ou na lista do juiz. Uma denúncia não é uma conclusão. Se um exame for aberto, podemos suspender a conta enquanto ele corre. A suspensão é preventiva. Você tem então sete dias para escrever uma defesa em /account/defense, também ligada no seu perfil. Em seguida há uma decisão registrada, com uma razão por escrito. Uma penalidade sem registro não vale.</p>
          <p>Um lugar publicado não é julgado de novo. Ele só é reexaminado se for comprovada fraude na própria onda.</p>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Pontos</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Os pontos do evento seguem o Art. 19: 1.000 pontos ao vencedor; depois 571, 393, 321, 250, 179, 125, 89, 64 e 43 do segundo ao décimo; 37, 32, 27, 23, 20, 17, 15, 13, 11, 9, 8 e 7 do 11º ao 22º; 5 do 23º em diante para qualquer outra onda válida. Num ranking semanal de 400 ondas, o 11º faz 37, o 22º faz 7, e do 23º ao 400º cada onda faz 5. Os pontos semanais são os daquela
          modalidade na semana ({week}). Os dez melhores pontos semanais nessa modalidade decidem a temporada. A
          classificação atualiza toda segunda. O veredito de segunda é calculado dentro da modalidade.
        </p>
      </section>
      <section className="mt-12" data-testid="rules-subranking-removal">
        <h2 className="font-serif text-3xl">Sub-rankings</h2>
        <p className="mt-3 leading-relaxed text-ink/80">{SUBRANKING_REMOVAL_RULES_PT}</p>
      </section>
      {/* GD-86 items 4 and 7 (Bruno 13/12 11:00 and 15:03): the Surfistas and Juízes pages moved here. */}
      <section id="surfers" className="mt-12 scroll-mt-8" data-testid="rules-surfers">
        <h2 className="font-serif text-3xl">
          Surfistas
          </h2>
        <PtSurfers />
        <SurferRights locale="pt" />
      </section>
      <section id="judges" className="mt-12 scroll-mt-8" data-testid="rules-judges">
        <h2 className="font-serif text-3xl">
          Juízes
          </h2>
        <PtJudges />
        <JudgeRights locale="pt" />
      </section>
      <OfficialConstitution notice />
      <Nav />
    </article>
  );
}

export function PtFaq() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Perguntas</p>
      <h1 className="mt-2 font-serif text-5xl">Perguntas</h1>
      <p className="mt-4 leading-relaxed text-ink/80">
        Respostas simples para um patrocinador, um surfista e um juiz. A Season One vai de {seasonRange}. {free}{" "}
        {modality} Pontos de antes da Season One não entram. O veredito sai toda segunda às {clock}.
      </p>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Patrocinadores</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          A GSR é um circuito de surfe assíncrono. Surfistas inscrevem uma onda. Cada juiz coloca uma onda nova na própria lista. O site
          publica o resultado toda segunda. Os pontos da temporada abrem em {longDatePt(SEASON_ONE.startsOn)}.
          Não publicamos contagem de visitantes, de seguidores nem um recorte demográfico. A Season One começa sem
          patrocinador. A página de patrocinadores mostra as três cadeiras (Apresentador fundador, Apresentador da modalidade e Patrocinador de sub-ranking), e a página de editais (/tenders) explica como elas são vendidas. Nenhuma das duas páginas é uma oferta. Parcerias:
          partnerships@gsr.surf.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Surfistas</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Cadastre-se e envie o arquivo original de vídeo. Um link não é uma inscrição. A inscrição no oceano e na
          piscina é gratuita. Envie sua melhor onda a cada semana, uma por modalidade. As inscrições fecham na sexta às 23:59 (UTC). Uma onda enviada depois disso entra na semana seguinte. O julgamento fecha no domingo às 23:59 (UTC). Não se acumulam semanas puladas. O mesmo arquivo não entra em duas modalidades. Os dez
          melhores pontos semanais naquela modalidade e divisão entram. Sua divisão segue a sua idade na data da onda, e você escolhe entre as divisões abertas à sua idade. Você precisa ter 13 anos ou mais no dia em que enviar a onda (18 anos ou
          mais para a Maior Onda Remada). Menores de 13 não criam conta. De 13 a 17 precisam do e-mail de um responsável. O responsável pode revogar o aceite ou apagar a conta pelo link no e-mail. Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos. Um pseudônimo
          é permitido. Não há checagem de identidade para entrar. Se houver prêmio, a identidade é verificada só então, nos termos do Art. 31. Maior Onda Remada é só por remada, sem reboque, só para 18 anos ou mais. Não há uma
          segunda modalidade de Maior Onda Remada. O veredito sai toda segunda às {clock}. Depois do ranking de segunda, o perfil do atleta lista as ondas publicadas com modalidade, semana, lugar e tamanho do field, e os pontos. Cada linha do ranking anual tem Ver onda para a melhor onda publicada daquele surfista na modalidade e divisão, com a semana, #X de N e os pontos. O Leaderboard mantém a tabela da temporada no topo; Esta semana fica no fim, com uma coluna por modalidade. Uma onda que ainda espera a segunda permanece oculta. Um surfista menor de 18 anos não tem vídeo público nem perfil público. Uma onda classificada tem um recibo
          público: o lugar, o nome de cada juiz depois do fechamento do julgamento, onde a onda ficou na lista de cada juiz e hashes que você
          pode recalcular. Durante a semana, as cédulas ficam seladas. Quando o julgamento se encerra, a cédula final de cada juiz é aberta no log público sob o nome desse juiz (<Link href="/audit">/audit</Link>). Confira um hash publicado na página de verificação. Você não pode recorrer de um lugar de segunda porque discorda de onde uma onda ficou na lista de um juiz. Esse veredito permanece. Você pode suscitar uma questão de integridade. Quem está autenticado pode denunciar uma onda que não é da temporada corrente, na página da onda ou na lista do juiz. Uma denúncia não é uma conclusão. Se um exame for aberto, podemos suspender a conta enquanto ele corre. Você tem então sete dias para escrever uma defesa em /account/defense, também ligada no seu perfil. Em seguida há uma decisão registrada, com uma razão por escrito. Um lugar publicado não é julgado de novo. Ele só é reexaminado se for comprovada fraude na própria onda. A explicação mais longa está nas Regras.
        </p>
        <h3 className="mt-6 font-serif text-2xl">{SUBRANKING_REMOVAL_FAQ_PT_Q}</h3>
        <p className="mt-3 leading-relaxed text-ink/80">{SUBRANKING_REMOVAL_FAQ_PT_A}</p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Juízes</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Julgar faz parte de participar. Cada 3 julgamentos valem 1 envio, acumulados ao longo da temporada: cada onda enviada usa 1 crédito e fica retida, fora do veredito semanal, enquanto você não tiver nenhum. Se não houver outras ondas para julgar agora, sua onda é liberada. Para entrar no veredito de segunda, termine essas colocações até domingo às 23:59 (UTC). São 3 julgamentos para 1 envio, acumulados ao longo da temporada. Uma onda de resposta conhecida já tem lugar. O juiz a coloca na própria lista antes de contar para o veredito. Ela não muda o lugar de um surfista. A página inicial deixa você experimentar essa lista sem conta. Esse
          ensaio não é um lugar publicado. Cada juiz
          coloca uma onda nova na própria lista. Eles não apresentam o resultado. Se uma pessoa apresenta a publicação de segunda, essa
          pessoa é quem apresenta a segunda. Quem apresenta não coloca ondas na lista e não muda um veredito. Contas são para pessoas a partir de 13 anos. Maior Onda Remada é aberta a partir dos 18 anos. Coloque na sua lista as ondas que
          são mostradas. {JUDGING_RULE_PT} Não use a lista para descobrir quem surfou. Não compartilhe uma conta. Uma denúncia de que
          uma onda não é da temporada corrente não é prova. Se um exame for aberto, o surfista tem sete dias para escrever uma defesa em /account/defense. O ranking publicado não é alterado ali. A lista não mostra quem surfou.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Termos e privacidade</h2>
        <p className="mt-3 leading-relaxed text-ink/80">
          Os <Link href="/pt/terms">Termos de uso</Link> regem a conta, o envio e o julgamento. A{" "}
          <Link href="/pt/privacy">Política de privacidade</Link> diz o que coletamos e como pedir acesso, correção ou
          exclusão. Pedidos de privacidade: privacy@gsr.surf.
        </p>
      </section>
    </article>
  );
}

export function PtHowItWorks() {
  const weeks = mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn);
  return (
    <article>
      <section className="bg-ocean text-paper">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="text-xs uppercase tracking-[0.28em] text-sand">
            Season One · {longDatePt(SEASON_ONE.startsOn)} a {longDatePt(SEASON_ONE.endsOn)}
          </p>
          <h1 className="mt-6 max-w-4xl font-serif text-6xl leading-[0.92]">A melhor onda vence.</h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-paper/85">
            Um circuito independente e assíncrono de surfe. Dezessete modalidades, seis divisões, masculinas e femininas, campeões semanais, um
            veredito toda segunda às {clock}. Você filma a onda, inscreve, e ela recebe um lugar. {free}{" "}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/pt/ranking" className="bg-paper px-5 py-3 text-ocean">
              Ver os rankings
            </Link>
            <Link href="/pt/sign-up" className="border border-paper/40 px-5 py-3">
              Criar uma conta de atleta
            </Link>
          </div>
        </div>
      </section>
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl md:grid-cols-2">
          <div className="px-5 py-10">
            <p className="font-serif text-5xl text-ocean">Gratuito</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink/75">
              {free} Sem mensalidade. Cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada.
            </p>
          </div>
          <div className="px-5 py-10">
            <p className="font-serif text-5xl text-ocean">Pontos</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink/75">
              Os pontos da temporada abrem em {longDatePt(SEASON_ONE.startsOn)}.
            </p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-serif text-4xl">Uma modalidade é o próprio torneio.</h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Na GSR, uma modalidade é um torneio: uma dimensão do surfe, com o próprio ranking e os próprios pontos, aberta
          toda semana de {longDatePt(SEASON_ONE.startsOn)} a {longDatePt(SEASON_ONE.endsOn)}. Uma onda por semana em
          cada modalidade. Envie sua melhor onda a cada semana, uma por modalidade. Os dez melhores pontos semanais
          nessa modalidade decidem a temporada. A onda pode ter sido surfada em qualquer lugar. {modality} Cada juiz coloca uma onda nova na própria lista.
        </p>
        <blockquote className="mt-8 border-l-2 border-gold pl-6">
          <p className="font-serif text-3xl leading-snug">&ldquo;Uma onda não recebe uma nota. Ela recebe um lugar.&rdquo;</p>
        </blockquote>
      </section>
      <section className="bg-foam">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-serif text-4xl">
            Dezessete modalidades. Seis divisões, masculinas e femininas.
            </h2>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2">
            {THEMES.map((theme) => (
              <li key={theme.slug} className="border border-line bg-paper px-4 py-3">
                <p className="text-xs uppercase tracking-widest text-gold">{weeks} semanas</p>
                <p className="mt-1 font-medium">{theme.namePt}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-8 flex flex-wrap gap-2 text-sm">
            {rankingDivisions("pt").map((division) => (
              <li key={division.id} className="border border-line bg-paper px-3 py-1">
                {division.label}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <HowItWorksLayers locale="pt" />
      <section id="watch" className="mx-auto max-w-3xl px-5 py-12">
        <h2 className="font-serif text-4xl">Veja como funciona · 60 s</h2>
        <p className="mt-4 leading-relaxed text-ink/80">{JUDGING_RULE_PT}</p>
      </section>
      <HowItWorksDemo locale="pt" />
    </article>
  );
}

/** /pt/about is the short manifesto (Bruno 09/12 10:16–10:18). */
export function PtAbout() {
  return <AboutManifesto locale="pt" />;
}
