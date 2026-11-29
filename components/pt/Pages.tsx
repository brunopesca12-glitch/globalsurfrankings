import type { ReactNode } from "react";
import Link from "next/link";
import { THEMES } from "@/lib/catalogue";
import { readMinimumAge } from "@/lib/min-age";
import { SEASON_ONE } from "@/lib/seasons";

const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

function longDatePt(iso: string): string {
  const month = MONTHS_PT[Number(iso.slice(5, 7)) - 1];
  const day = Number(iso.slice(8, 10));
  const year = iso.slice(0, 4);
  const dayLabel = day === 1 ? "1º" : String(day);
  return `${dayLabel} de ${month} de ${year}`;
}

const seasonRange = `${longDatePt(SEASON_ONE.startsOn).replace(/ de \d{4}$/, "")} a ${longDatePt(SEASON_ONE.endsOn)}`;
const week = "segunda a domingo, UTC (domingo 21:00 a domingo 20:59, horário de São Paulo)";
const draft = "Minuta — em revisão jurídica; versão final antes do lançamento";
const clock = "12:00, horário de São Paulo";
const camera = "Exigimos o arquivo original da câmera, inteiro, sem cortes.";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-serif text-4xl">{title}</h1>
      {children}
      <nav className="mt-12 flex flex-wrap gap-4 text-sm">
        <Link href="/pt/terms">Termos</Link>
        <Link href="/pt/privacy">Privacidade</Link>
        <Link href="/pt/rules">Regras</Link>
      </nav>
    </article>
  );
}

export function PtHome() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-serif text-4xl">A GSR é o ranking mundial semanal do surfe por envio de vídeo.</h1>
      <p className="mt-4">
        Para surfistas a partir de 13 anos. A Season One vai de {seasonRange}. Envie sua melhor onda a cada semana, uma
        por modalidade.
      </p>
      <p className="mt-4">
        Founding Presenter é o nome de quem apresenta a GSR. A Season One abre sem patrocinador.
      </p>
      <p className="mt-4">Juízes comparam as ondas. O quadro sai toda segunda às {clock}.</p>
      <p className="mt-4">A semana vai de {week}.</p>
      <ul className="mt-4">
        {THEMES.map((theme) => (
          <li key={theme.slug}>
            <Link href={`/board/${theme.slug}`}>{theme.name}</Link>
            {theme.slug === "biggest-paddle-in" ? " — a maior onda remada, só por remada, nas quatro divisões, só para 18 anos ou mais." : null}
          </li>
        ))}
      </ul>
      <p className="mt-4">
        De 13 a 17, a entrada pede o aceite do responsável. Menores de 13 não abrem conta. Biggest Paddle-In Wave é só
        para 18 anos ou mais.
      </p>
    </article>
  );
}

export function PtSponsors() {
  return (
    <Shell title="Founding Presenter">
      <p className="mt-4">
        A GSR é o ranking mundial semanal do surfe por envio de vídeo. Envie sua melhor onda a cada semana, uma por
        modalidade. Juízes comparam as ondas. A semana vai de {week}. Os quadros saem toda segunda às {clock}.
      </p>
      <p className="mt-4">
        Founding Presenter é o nome de quem apresenta a GSR. Quem apresenta não é dono da liga, do nome nem da
        plataforma. Não há lista de preço.
      </p>
      <p className="mt-4">O canal de parcerias será anunciado nesta página.</p>
    </Shell>
  );
}

export function PtJudges() {
  return (
    <Shell title="Julgamento na GSR">
      <p className="mt-4">Juízes comparam as ondas na mesma modalidade. O juiz não vê o nome do surfista.</p>
      <p className="mt-4">A semana vai de {week}. Os quadros saem toda segunda às {clock}.</p>
      <p className="mt-4">
        Como um resultado se confirma será publicado nas <Link href="/pt/rules">Regras</Link> antes da abertura.
      </p>
      <p className="mt-4">As candidaturas de juiz serão anunciadas nesta página.</p>
    </Shell>
  );
}

export function PtSurfers() {
  return (
    <Shell title="Surfistas">
      <p className="mt-4">
        Envie sua melhor onda a cada semana, uma por modalidade. Uma onda crua, não publicada. A semana vai de {week}.
      </p>
      <p className="mt-4">Pontos de antes da Season One não entram na Season One.</p>
      <p className="mt-4">
        A idade da divisão é a idade em {longDatePt(SEASON_ONE.ageAsOf)}. Abaixo de 40 é Open. 40 ou mais é Masters 40+.
        {camera}
      </p>
      <p className="mt-4">Um pseudônimo é permitido. Não há KYC.</p>
      <p className="mt-4">Biggest Paddle-In Wave é só por remada, sem reboque, só para 18 anos ou mais.</p>
      <p className="mt-4">O veredito sai toda segunda às {clock}. Juízes comparam as ondas.</p>
    </Shell>
  );
}

export function PtRules() {
  return (
    <Shell title="As regras">
      <p className="mt-4">
        Surfistas enviam ondas. Juízes comparam as ondas. Toda segunda às {clock} os lugares são publicados. A Season
        One vai de {seasonRange}. Biggest Paddle-In Wave é só para 18 anos ou mais. {camera}
      </p>
      <p className="mt-4">A semana vai de {week}. A classificação atualiza toda segunda.</p>
      <ul className="mt-4">
        {THEMES.map((theme) => (
          <li key={theme.slug}>{theme.name}</li>
        ))}
      </ul>
    </Shell>
  );
}

export function PtFaq() {
  return (
    <Shell title="Perguntas">
      <p className="mt-4">
        A Season One vai de {seasonRange}. Pontos de antes da Season
        One não entram. O veredito sai toda segunda às {clock}.
      </p>
      <p className="mt-4">
        Envie sua melhor onda a cada semana, uma por modalidade. A semana vai de {week}. O canal de parcerias será
        anunciado nesta página.
      </p>
      <p className="mt-4">Não há KYC. Os dez melhores resultados da modalidade entram no ranking.</p>
      <p className="mt-4">Biggest Paddle-In Wave é só para 18 anos ou mais. Não há uma segunda modalidade de onda grande.</p>
      <p className="mt-4">
        Como um resultado se confirma será publicado nas <Link href="/pt/rules">Regras</Link> antes da abertura.
      </p>
    </Shell>
  );
}

export function PtAbout() {
  return (
    <Shell title="Sobre">
      <p className="mt-4">
        A GSR é um circuito independente. Envie sua melhor onda a cada semana, uma por modalidade. Juízes comparam as
        ondas. O veredito sai toda segunda às {clock}.
      </p>
      <ul className="mt-4">
        {THEMES.map((theme) => (
          <li key={theme.slug}>{theme.name}</li>
        ))}
      </ul>
    </Shell>
  );
}

export function PtTerms() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p>{draft}</p>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Termos de uso</h1>
      <p className="mt-4 text-sm text-ink/60">Versão 2026-11-29. Estes termos regem gsr.surf e globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">O serviço</h2>
        <p>
          Global Surf Rankings (&ldquo;GSR&rdquo;) é um circuito de surfe assíncrono. Você inscreve uma onda, os pares
          lhe dão um lugar, e a segunda publica um lugar ordinal. Os pontos da temporada e a situação no ranking são
          publicados.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Contas</h2>
        <p>
          Uma pessoa, uma conta. Você informa um apelido, e-mail, senha e data de nascimento. O apelido é o nome nos
          quadros. Um pseudônimo é permitido para todos. Não pedimos nome civil. Não pedimos documento de identidade
          para criar a conta ou para inscrever uma onda. Você é responsável por manter a senha em sigilo. A partir dos
          18 anos você também pode guardar país, cidade, clube, uma nota curta e hashtags.
        </p>
        <p>
          {adultsOnly
            ? "Você precisa ter 18 anos ou mais. Se tiver menos de 18, não pode criar uma conta."
            : "Você precisa ter 13 anos ou mais. Se tiver menos de 13, não pode criar uma conta."}{" "}
          Guardamos a data de nascimento para verificar a idade e definir a divisão (Open, ou Masters 40+ a partir dos
          40 anos, masculina e feminina, no último dia da temporada). Você não pode alterar essa data. Um erro pode ser
          corrigido. Não publicamos a data.
        </p>
        <p>
          Biggest Paddle-In Wave é só por remada, sem reboque, e é julgada pela maior onda remada. É aberta a partir
          dos 18 anos. Uma conta mais nova não pode escolhê-la nem inscrever uma onda nela.
        </p>
        {adultsOnly ? null : (
          <>
            <p>
              Se você tem de 13 a 15, ou 16 ou 17, informa o e-mail de um pai, mãe ou responsável. Tem de ser diferente
              do seu. Enviamos a esse responsável um link para aceitar estes termos por você, e um link para apagar a
              conta. O link de aceite expira em 7 dias e funciona uma vez. Até o aceite, você pode entrar e vê uma
              página de espera. Não pode inscrever uma onda, não tem perfil público e não está em um quadro. Não
              guardamos divisão, país nem cidade até o aceite.
            </p>
            <p>
              Depois do aceite, e enquanto você tiver menos de 18 anos, suas ondas podem ser julgadas e seu apelido
              pode aparecer em um quadro. Não há vídeo público nem perfil público. Essas páginas pedem aos mecanismos
              de busca que não as indexem. Você não pode seguir nem ser seguido, e seu nome de julgamento permanece
              oculto. No seu 18º aniversário os limites de idade só podem terminar depois que você mesmo optar. Nada
              dos anos de menor é publicado por si. O link de exclusão do responsável usa a mesma exclusão de qualquer
              outra conta. Guardamos o registro do aceite — a hora, o endereço de rede, o navegador, o e-mail do
              responsável e a versão dos termos — mesmo se a conta for apagada depois.
            </p>
          </>
        )}
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Envios</h2>
        <p>
          A inscrição é gratuita. Uma onda por semana em cada modalidade. Wave Pool é uma modalidade e usa o mesmo
          limite. Não se acumulam semanas não usadas.
        </p>
        <p>
          Todo envio tem de ser a sua filmagem original. Envie sua melhor onda a cada semana, uma por modalidade. Ela
          nunca pode ter sido publicada em rede social ou outra plataforma. Você confirma isso ao inscrever. A mesma
          onda não pode ser inscrita duas vezes, nem em uma segunda modalidade, inclusive uma cópia salva de novo,
          cortada ou recortada. O clipe tem de caber na modalidade que você escolheu. {camera}
        </p>
        <p>
          Republicar uma onda antiga, ou uma onda que já tenha sido publicada em qualquer lugar, é quebra destes termos
          e leva a um banimento. A GSR pode recusar o envio, removê-lo e encerrar a conta. Um surfista ou juiz
          autenticado pode denunciar uma onda que já tenha sido publicada. Nós analisamos essa denúncia.
        </p>
        <p>
          Ao enviar, você marca duas declarações: que você é o surfista na onda, e que você a filmou ou tem a permissão
          de quem filmou. Essas marcas concedem à GSR uma licença não exclusiva para exibir, classificar e promover a
          onda. A autoria permanece com o surfista e com quem filmou. Cada marca é guardada com a hora e a versão dos
          termos, assim como o seu aceite destes termos no cadastro e no envio.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Julgamento</h2>
        <p>
          Para ser julgado, você julga. Um envio entra no veredito de segunda quando a fila da semana está completa.
          Você compara ondas. Você não compara a sua própria divisão nem a de um colega de clube declarado. A tela não
          mostra o surfista. Uma onda é classificada quando os juízes daquela modalidade a compararam. Sem isso, a onda
          não é classificada e espera até a segunda seguinte. Como um resultado se confirma será publicado nas{" "}
          <Link href="/pt/rules" className="text-ocean hover:underline">
            Regras
          </Link>{" "}
          antes da abertura da temporada. A GSR registra que os juízes julgaram e que os votos permanecem lacrados e
          podem ser conferidos. Os juízes não são nomeados. Cada onda julgada tem um recibo público: um pseudônimo
          estável, a pontuação de olho no momento do voto, os totais das comparações e os hashes que qualquer pessoa
          pode recalcular.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Pontos</h2>
        <p>
          Os pontos da temporada são calculados a partir dos lugares publicados e podem mudar até o fechamento da
          temporada, porque o tamanho do campo muda.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Uso aceitável</h2>
        <p>
          Não se passe por outro surfista, não compartilhe uma conta, não ataque o site, não o raspe de um modo que o
          degrade, não envie malware e não inscreva filmagem que você não tem o direito de usar. Não inclua informação
          privada de outra pessoa em um vídeo ou em uma nota de perfil.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Suspensão</h2>
        <p>
          Uma denúncia de que uma onda já foi vista é uma denúncia, não uma prova. Podemos suspender a conta enquanto
          ela é analisada. A suspensão é preventiva. Enviamos um aviso por e-mail e você tem uma defesa escrita de sete
          dias. Um banimento permanente é uma decisão posterior, registrada, com um motivo escrito.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Avisos</h2>
        <p>
          O site é oferecido conforme a disponibilidade. Rankings, pontos e a reprodução de vídeo podem ser
          interrompidos. Não garantimos que um lugar ou um total de pontos esteja livre de erro, nem que um vídeo
          funcione em todo aparelho. Surfar é perigoso. Inscrever uma onda na GSR não torna a GSR responsável por como
          ou onde ela foi surfada.
        </p>
        <p>
          Na medida em que a lei permite, a GSR não responde por pontos perdidos, ranking perdido, filmagem perdida ou
          danos indiretos decorrentes do uso do site. Nada nestes termos limita responsabilidade que não possa ser
          legalmente limitada.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Alterações e lei</h2>
        <p>
          Podemos atualizar estes termos. Se a mudança exigir um novo aceite, o número da versão muda e os formulários
          de cadastro e de envio perguntam de novo. O uso continuado depois de uma atualização publicada é aceite das
          partes que não exigem uma nova marcação. Estes termos são regidos pelas leis do Brasil. Os tribunais de São
          Paulo têm jurisdição, sem retirar qualquer direito de um consumidor de processar no seu domicílio.
        </p>
        <p>Dúvidas: privacy@gsr.surf.</p>
      </section>
    </div>
  );
}

export function PtPrivacy() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p>{draft}</p>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Política de privacidade</h1>
      <p className="mt-4 text-sm text-ink/60">Versão 2026-11-29. Esta política descreve gsr.surf e globalsurfrankings.com.</p>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Quem somos</h2>
        <p>A Global Surf Rankings opera o circuito em gsr.surf. Para pedidos de privacidade, escreva para privacy@gsr.surf.</p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Controlador</h2>
        <p>
          GSR — Global Surf Rankings (gsr.surf, globalsurfrankings.com e domínios relacionados) é operada em nome
          próprio pela pessoa {"{{CONTROLADOR_NOME}}"}, residente no Brasil. Ele é o controlador dos dados pessoais
          descritos aqui (LGPD, art. 5, VI). Ainda não há empresa. &ldquo;GSR&rdquo; e &ldquo;Global Surf Rankings&rdquo;
          não são uma empresa.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Encarregado</h2>
        <p>
          O próprio operador, {"{{CONTROLADOR_NOME}}"}, atua como encarregado. Canal: privacy@gsr.surf.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Transferência internacional</h2>
        <p>
          Nossos processadores tratam dados nos Estados Unidos e possivelmente em outros lugares. As transferências se
          apoiam no art. 33 da LGPD. A base legal e as salvaguardas serão nomeadas aqui antes do lançamento.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">O que coletamos</h2>
        <p>Quando você cria uma conta ou inscreve uma onda, coletamos:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Um apelido, e-mail e uma senha com hash. Não guardamos a senha em si, e não pedimos nome civil.</li>
          <li>Data de nascimento, para verificar as faixas de idade e colocar você em uma divisão. Você não pode alterá-la. Um erro pode ser corrigido.</li>
          {adultsOnly ? null : (
            <li>Para idades de 13 a 17, o e-mail de um responsável. Depois do aceite, guardamos a hora, o endereço de rede, o navegador, esse e-mail e a versão dos termos. Esse registro permanece se a conta for apagada.</li>
          )}
          <li>
            Divisão de gênero e país, quando um registro de atleta é aberto. Para idades de 13 a 17 esse registro só é
            aberto depois que um responsável aceita. Cidade, clube, uma nota curta e hashtags são guardados só para um
            usuário de 18 anos ou mais cujo perfil público esteja aberto. Um cadastro de 13 a 17 não guarda cidade,
            clube, nota nem hashtags.
          </li>
          <li>Arquivos de vídeo ou links que você envia, um hash criptográfico do arquivo e hashes perceptuais de quadros amostrados.</li>
          <li>A declaração de onda não publicada que você marca, e a versão dos termos e o horário do seu aceite, na conta e no envio.</li>
          <li>Cédulas de julgamento: quais ondas você comparou e a ordem que guardou. Cédulas individuais não são publicadas.</li>
          <li>Denúncias de que uma onda já foi publicada, e notas dessa análise.</li>
        </ul>
        <p>
          O servidor também recebe dados técnicos usuais: endereço IP, tipo de navegador e a hora do pedido, nos
          registros do hospedeiro. O acesso usa um cookie de sessão.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Por quê</h2>
        <p>
          Usamos esses dados para operar a conta, atribuir a divisão, aceitar ou recusar um envio, detectar filmagem
          duplicada ou já publicada, conduzir o julgamento entre pares, publicar lugares e pontos da temporada, e
          proteger o site. As bases legais são o contrato (prestar o circuito em que você se inscreveu), o legítimo
          interesse (integridade dos rankings, segurança e denúncias de abuso) e o consentimento quando o pedimos,
          inclusive a marcação dos termos e a declaração de onda não publicada.
        </p>
        <p>
          A data de nascimento é usada para a verificação de idade e para a divisão. Ela não aparece em página pública.{" "}
          {adultsOnly
            ? "O perfil público mostra a divisão, o apelido e os campos que você escolhe exibir."
            : "A partir dos 18 anos o perfil público mostra a divisão, o apelido e os campos que você escolhe exibir. Abaixo de 18, depois que um responsável aceita, os quadros mostram só o apelido."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Verificação dos vídeos</h2>
        <p>
          Quadros de um envio podem ser mandados a um modelo de visão para ver se o clipe cabe no título. Um erro claro
          é recusado. Uma leitura incerta é mantida e marcada para análise. Se essa verificação não estiver
          configurada, a onda ainda é aceita e marcada para análise. Não usamos os quadros para treinar um modelo
          público nosso. O provedor processa os quadros para responder a essa verificação.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Com quem compartilhamos</h2>
        <p>Usamos processadores para hospedar o produto:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>O hospedeiro da aplicação e, quando configurado, o armazenamento de arquivos.</li>
          <li>O hospedeiro do banco de dados.</li>
          <li>
            O serviço que envia e-mail de redefinição de senha
            {adultsOnly ? "" : " e e-mail ao responsável"} a partir de no-reply@gsr.surf, quando esse correio está
            configurado. Se não for enviado, guardamos a mensagem para enviar depois.
          </li>
          <li>Um provedor de modelo de visão, só para a verificação de título descrita acima, quando uma chave está definida.</li>
        </ul>
        <p>
          Não vendemos dados pessoais. Nós os compartilhamos se a lei exigir, ou para investigar um banimento por onda
          publicada ou duplicada. As páginas públicas mostram seu nome, divisão, pontos, lugares e os vídeos que você
          inscreveu.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Por quanto tempo</h2>
        <p>
          Os dados da conta e os envios permanecem pela temporada e enquanto os rankings que dependem deles estiverem
          publicados. Os tokens de redefinição de senha expiram depois de 60 minutos e são de uso único. Os registros
          do hospedeiro são guardados por segurança por um período limitado. Você pode pedir que apaguemos uma conta.
          Podemos reter um registro de banimento, e os hashes necessários para impedir que uma onda banida seja
          inscrita de novo.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Seus direitos</h2>
        <p>
          Você pode pedir acesso, correção ou exclusão a partir do seu perfil. Respondemos em 15 dias. A exclusão
          remove ou anonimiza a conta. Um ranking publicado não é reaberto. Podemos guardar um registro de banimento, e
          os hashes que impedem que uma onda banida seja inscrita de novo. Isso registra um pedido e envia um e-mail de
          confirmação quando o correio está configurado. Nós tocamos a lista. Escreva também para privacy@gsr.surf. Sexo
          e data de nascimento permanecem fixos depois do cadastro porque definem a divisão; a correção de um erro
          continua disponível por esse pedido.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Crianças</h2>
        {adultsOnly ? (
          <p>Você precisa ter 18 anos ou mais. Não abrimos conta para quem tem menos de 18.</p>
        ) : (
          <>
            <p>
              Você precisa ter 13 anos ou mais. Não abrimos conta para quem tem menos de 13. Idades de 13 a 15 e de 16
              a 17 precisam do aceite de um responsável antes que a conta possa inscrever uma onda. Até esse aceite, a
              conta pode entrar e não pode julgar, inscrever uma onda nem aparecer em um quadro. Uma conta pendente
              cujo link de aceite expirou é apagada por uma tarefa diária. O surfista pode pedir que enviemos um novo
              link enquanto a conta ainda estiver pendente.
            </p>
            <p>
              Depois do aceite, a conta é classificada sob um apelido. Não há vídeo público nem perfil público. Essas
              páginas não estão no mapa do site. Pede-se aos mecanismos de busca que não indexem o cartão, o arquivo e
              as páginas do responsável. Cidade, clube, uma nota e hashtags não são guardados para um menor, e o nome
              público é um apelido, não um nome civil completo. Um menor não é nomeado como juiz. No 18º aniversário o
              perfil e os vídeos permanecem privados até o surfista optar.
            </p>
            <p>
              O aceite do responsável é separado dos Termos de uso. Ele diz que os juízes veem o vídeo, que o perfil
              público permanece fechado, e que o registro de consentimento é guardado por cinco anos e depois apagado.
              O registro contém a hora, o endereço de rede, o navegador, o e-mail do responsável, o nome do
              responsável, o vínculo e um hash com chave do e-mail do surfista. O responsável pode revogar esse aceite
              ou apagar a conta pelo link no e-mail, inclusive depois que o link de exclusão de um ano tiver expirado.
              A revogação remove os vídeos e devolve a conta à espera.
            </p>
          </>
        )}
        <p>
          Um envio grande vai direto para armazenamento privado de arquivo. Esse endereço não pode ser buscado sem o
          token do armazenamento, e não é um link público. O servidor o lê com esse token, remuxa o arquivo e o apaga.
          Se o envio for recusado, o arquivo é apagado antes de o erro ser mostrado. Se o envio for abandonado, uma
          tarefa diária apaga esses arquivos privados depois de 24 horas. Eles nunca recebem uma URL pública, e não há
          janela pública. O remux é o que guardamos. Ele é servido só pelo site depois de uma verificação de acesso ou,
          para um original privado que precise ser entregue, por um link assinado que dura cinco minutos. Não
          guardamos coordenadas no envio.{" "}
          {adultsOnly
            ? "Coordenadas desenhadas na imagem não são removidas, e uma sobreposição visível é enviada para análise."
            : "Coordenadas desenhadas na imagem não são removidas; um menor precisa confirmar que a imagem não as tem, e uma sobreposição visível é enviada para análise."}{" "}
          Se o remux não puder ser feito, o original permanece em armazenamento privado, sem URL pública.{" "}
          {adultsOnly
            ? "Um original privado é guardado por 90 dias."
            : "O original privado de um menor é guardado por 30 dias. O dos demais é guardado por 90 dias."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Transferências e alterações</h2>
        <p>
          Hospedeiros podem tratar dados fora do seu país, inclusive nos Estados Unidos. As salvaguardas serão
          nomeadas antes do lançamento (veja Transferência internacional). Atualizaremos esta política quando a prática
          mudar, e mudaremos a data da versão no topo. O cookie de sessão é essencial para o acesso. Não o usamos para
          publicidade.
        </p>
      </section>
    </div>
  );
}
