import { TERMS_VERSION } from "@/lib/legal";
import { ART16_PT } from "@/lib/art16";
import { GUARDIAN_VIDEO_LICENSE_VERSION } from "@/lib/guardian";
import { readMinimumAge } from "@/lib/min-age";
import { controllerLabel } from "@/lib/public-site";

export { PtAbout, PtFaq, PtHome, PtHowItWorks, PtJudges, PtRules, PtSponsors, PtSurfers } from "@/components/pt/audience";

const draft = "Minuta — em revisão jurídica; versão final antes do lançamento";
const camera = "Exigimos o arquivo original da câmera, cortado só no início e no fim da onda, sem nenhuma edição dentro da onda.";

export function PtTerms() {
  const adultsOnly = readMinimumAge() === 18;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p>{draft}</p>
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">Termos de uso</h1>
      <p className="mt-4 text-sm text-ink/60">Versão {TERMS_VERSION}. Estes termos regem gsr.surf e globalsurfrankings.com.</p>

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
          rankings. Um pseudônimo é permitido para todos. Não pedimos nome civil. Não pedimos documento de identidade
          para criar a conta ou para inscrever uma onda. Você é responsável por manter a senha em sigilo. A partir dos
          18 anos você também pode guardar país, cidade, clube, uma nota curta e hashtags.
        </p>
        <p>
          {adultsOnly ? null : "Você precisa ter 13 anos ou mais. Se tiver menos de 13, não pode criar uma conta. "}
          Guardamos a data de nascimento para verificar a idade e definir a divisão (Open, Masters 40+, 50+, 60+, sub-18 ou sub-15, masculina e feminina, pela sua idade na data da onda). Você não pode alterar essa data. Um erro pode ser
          corrigido. Não publicamos a data.
        </p>
        <p>
          Maior Onda Remada é só por remada, sem reboque, e é julgada pela maior onda remada. É aberta a partir
          dos 18 anos. Uma conta mais nova não pode escolhê-la nem inscrever uma onda nela.
        </p>
        {adultsOnly ? null : (
          <>
            <p>
              Se você tem de 13 a 17, informa o e-mail de um pai, mãe ou responsável. Tem de ser diferente
              do seu. Enviamos a esse responsável um link para aceitar estes termos por você, e um link para apagar a
              conta. O link de aceite expira em 7 dias e funciona uma vez. Até o aceite, você pode entrar e ver uma
              página de espera. Não pode inscrever uma onda, não tem perfil público e não está em um ranking. Não
              guardamos divisão, país nem cidade até o aceite. A caixa que você marca no cadastro é um reconhecimento
              de que o responsável vai aceitar estes termos. Não é o seu aceite. Guardamos a hora desse reconhecimento.
              Não guardamos um aceite dos termos nem uma versão dos termos na sua conta no cadastro.
            </p>
            <p>
              Depois do aceite, e enquanto você tiver menos de 18 anos, suas ondas podem ser julgadas e seu apelido
              pode aparecer em um ranking. Não há vídeo público nem perfil público. Essas páginas pedem aos mecanismos
              de busca que não as indexem. Você não pode seguir nem ser seguido, e seu nome de julgamento permanece
              oculto. No seu 18º aniversário os limites de idade só podem terminar depois que você mesmo optar. Nada
              dos anos de menor é publicado por si. O link de exclusão do responsável usa a mesma exclusão de qualquer
              outra conta. O responsável aceita estes termos. Esse aceite fica no registro de consentimento do
              responsável — a hora, o endereço de rede, o navegador, o e-mail do responsável, o nome do responsável, o
              vínculo e a versão dos termos — mesmo se a conta for apagada depois. Não copiamos esse aceite para a sua
              conta.
            </p>
            <p>
              Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os
              julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de
              adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os
              Termos.
            </p>
          </>
        )}
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Envios</h2>
        <p>
          A inscrição é gratuita. Uma onda por semana em cada modalidade. As modalidades de piscina usam o mesmo
          limite. Não se acumulam semanas não usadas.
        </p>
        <p>
          Todo envio tem de ser a sua filmagem original. Envie sua melhor onda a cada semana, uma por modalidade. A mesma
          onda não pode ser inscrita duas vezes, nem em uma segunda modalidade, inclusive uma cópia salva de novo,
          cortada ou recortada. Reeditar uma onda que já foi inscrita — recortando, cortando ou alterando de qualquer forma — e enviá-la de novo para passar pela detecção de ondas repetidas não é permitido. Se isso for detectado, pela verificação automática ou por revisão manual, a onda e os seus pontos são anulados e a conta é banida por um ano. O clipe tem de caber na modalidade que você escolheu. {camera}
        </p>
        <p>
          Enviar uma onda de fora da temporada corrente, ou uma declaração falsa, é quebra destes termos
          e leva a um banimento de um ano. A onda e os seus pontos são anulados. A GSR pode recusar o envio e removê-lo. Um surfista ou juiz
          autenticado pode denunciar uma onda que não é da temporada corrente. Nós analisamos essa denúncia.
        </p>
        <p>
          Ao enviar, você confirma: você é o surfista que surfa a onda, tem os direitos sobre as imagens e a onda foi surfada na temporada corrente. A autoria permanece com o surfista. Se você tem 18 anos ou mais, essas
          marcas concedem à GSR uma licença não exclusiva para exibir, classificar e promover a onda, e guardamos a
          hora e a versão dessa licença no envio. O seu aceite destes termos é registrado no cadastro e de novo em cada
          envio, na sua conta e no envio. Se você tem de 13 a 17, você não aceita estes termos e não concede essa
          licença. O responsável aceitou os termos e concedeu uma licença limitada ao julgamento e ao ranking, sem
          exibição pública nem promoção. As caixas que você marca no envio só declaram os fatos. Guardamos a hora
          desses reconhecimentos no envio. Os campos de licença ficam vazios. Não guardamos um aceite dos termos nem
          uma versão dos termos na sua conta.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Julgamento</h2>
        <p>
          Julgar faz parte de participar. Cada 3 julgamentos valem 1 envio, acumulados ao longo da temporada: cada onda enviada usa 1 crédito e fica retida, fora do veredito semanal, enquanto você não tiver nenhum. Se não houver outras ondas para julgar agora, sua onda é liberada. Para entrar no veredito de segunda, termine essas colocações até domingo às 23:59 (UTC).
          Você coloca cada onda nova na sua lista. O sistema nunca mostra a você uma onda sua, nem uma onda da combinação exata de modalidade e divisão em que você se inscreveu nesta temporada — você pode julgar todas as outras combinações. Ele não confere vínculos de parentesco ou de patrocínio. Declare a privacy@gsr.surf, com o assunto &apos;Ties&apos;, o vínculo com filho ou tutelado, cônjuge ou parente próximo, ou com quem tem com você patrocínio, emprego ou representação. Você julga o que lhe é apresentado e não se recusa. A tela não
          mostra o surfista. Uma onda é classificada quando os juízes daquela modalidade a colocam na própria lista. Sem isso, a onda
          não é classificada e espera até a segunda seguinte. As cédulas ficam seladas durante a semana; quando o julgamento se encerra, a cédula final de cada juiz é aberta no log público. Uma colocação pode ser alterada até domingo às 23:59 (UTC). Depois disso, ela fica definitiva. Cada onda julgada tem um recibo público: o nome dos juízes depois do fechamento, o lugar da onda na lista de cada juiz e os hashes que qualquer pessoa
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
          Uma denúncia de que uma onda não é da temporada corrente é uma denúncia, não uma prova. Podemos suspender a conta enquanto
          ela é analisada. A suspensão é preventiva. Enviamos um aviso por e-mail e você tem uma defesa escrita de sete
          dias. Um banimento de um ano é uma decisão posterior, registrada, com um motivo escrito.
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
  const controller = controllerLabel("pt");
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
          próprio pela pessoa {controller}, residente no Brasil. Ele é o controlador dos dados pessoais
          descritos aqui (LGPD, art. 5, VI). Ainda não há empresa. &ldquo;GSR&rdquo; e &ldquo;Global Surf Rankings&rdquo;
          não são uma empresa.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Encarregado</h2>
        <p>
          O próprio operador, {controller}, atua como encarregado. Canal: privacy@gsr.surf.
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
            <li>
              Para idades de 13 a 17, o e-mail de um responsável e a hora em que você reconheceu que o responsável vai
              aceitar os termos. Essa marcação é um reconhecimento, não o seu aceite. Não guardamos um aceite dos
              termos nem uma versão dos termos na sua conta no cadastro. Quando o responsável aceita, o registro de
              consentimento guarda a hora, o endereço de rede, o navegador, o e-mail do responsável, o nome do
              responsável, o vínculo e a versão dos termos. Esse registro permanece se a conta for apagada.
            </li>
          )}
          <li>
            Divisão de gênero e país, quando um registro de atleta é aberto. Para idades de 13 a 17 esse registro só é
            aberto depois que um responsável aceita. Cidade, clube, uma nota curta e hashtags são guardados só para um
            usuário de 18 anos ou mais cujo perfil público esteja aberto. Um cadastro de 13 a 17 não guarda cidade,
            clube, nota nem hashtags.
          </li>
          <li>Arquivos de vídeo ou links que você envia, um hash criptográfico do arquivo e hashes perceptuais de rankings amostrados.</li>
          <li>
            A declaração de envio que você marca: que você é o surfista, que tem os direitos sobre as imagens e que a onda foi surfada na temporada corrente. Se você tem 18 anos ou mais, a versão dos termos e a
            hora do seu aceite, na conta e no envio, no cadastro e em cada envio, e a hora e a versão da licença que as
            duas marcas do vídeo concedem. Se você tem de 13 a 17, o aceite e a licença do vídeo pertencem ao
            responsável. Essa licença cobre só o julgamento e o ranking, não a exibição pública nem a promoção. O
            registro de consentimento do responsável guarda o texto da licença e a versão. Suas marcas no envio só
            declaram que você é o surfista na onda e que é dono das imagens ou tem o direito de enviá-las. Guardamos a hora desses
            reconhecimentos no envio. Não guardamos uma licença, um aceite dos termos nem uma versão dos termos na sua
            conta.
          </li>
          <li>Cédulas de julgamento: quais ondas você colocou na lista e a ordem que guardou. {ART16_PT}</li>
          <li>Denúncias de que uma onda não é da temporada corrente, e notas dessa análise.</li>
          <li>Quando um juiz abre o vídeo de um menor, a conta do juiz, o envio e a hora.</li>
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
          duplicada ou que não é da temporada corrente, conduzir o julgamento entre pares, publicar lugares e pontos da temporada, e
          proteger o site. As bases legais são o contrato (prestar o circuito em que você se inscreveu), o legítimo
          interesse (integridade dos rankings, segurança e denúncias de abuso) e o consentimento quando o pedimos,
          inclusive a marcação dos termos e a declaração de envio.
        </p>
        <p>
          A data de nascimento é usada para a verificação de idade e para a divisão. Ela não aparece em página pública.{" "}
          {adultsOnly
            ? "O perfil público mostra a divisão, o apelido e os campos que você escolhe exibir."
            : "A partir dos 18 anos o perfil público mostra a divisão, o apelido e os campos que você escolhe exibir. Abaixo de 18, depois que um responsável aceita, os rankings mostram só o apelido."}
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Verificação dos vídeos</h2>
        <p>
          Toda onda enviada passa por uma checagem técnica automática dos rankings do arquivo, inclusive ondas de
          surfistas com menos de 18 anos. As mesmas checagens técnicas valem para todos os atletas. Uma onda que
          precisa de uma pessoa fica fora do julgamento até essa revisão terminar. Não usamos os rankings para treinar um
          modelo público nosso. O provedor do modelo de visão processa os rankings para responder à checagem.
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
            {adultsOnly ? "" : " e e-mail ao responsável"} a partir de no-reply@gsr.surf. Se não for enviado,
            guardamos a mensagem para enviar depois.
          </li>
          <li>Um provedor de modelo de visão, só para a checagem automática dos rankings descrita acima, quando essa checagem estiver ligada.</li>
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
          inscrita de novo. O registro de acesso do juiz é guardado por cinco anos e depois apagado.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Seus direitos</h2>
        <p>
          Você pode pedir acesso, correção ou exclusão a partir do seu perfil. Respondemos em 15 dias. A exclusão
          remove ou anonimiza a conta. Um ranking publicado não é reaberto. Podemos guardar um registro de banimento, e
          os hashes que impedem que uma onda banida seja inscrita de novo. O pedido fica registrado. Depois atendemos
          cada pedido. Escreva também para privacy@gsr.surf. Sexo
          e data de nascimento permanecem fixos depois do cadastro porque definem a divisão; a correção de um erro
          continua disponível por esse pedido. Você pode pedir informação sobre o registro de acesso do juiz; nós o apagamos depois de 5 anos, inclusive depois que a conta do menor, o envio ou a conta do juiz for apagada.
        </p>
      </section>

      <section className="mt-10 space-y-3 leading-relaxed text-ink/85">
        <h2 className="font-serif text-3xl text-ink">Crianças</h2>
        {adultsOnly ? null : (
          <>
            <p>
              Você precisa ter 13 anos ou mais. Não abrimos conta para quem tem menos de 13. Idades de 13 a 17
              precisam do aceite de um responsável antes que a conta possa inscrever uma onda. Até esse aceite, a
              conta pode entrar e não pode julgar, inscrever uma onda nem aparecer em um ranking. Uma conta pendente
              cujo link de aceite expirou é apagada por uma tarefa diária. O surfista pode pedir que enviemos um novo
              link enquanto a conta ainda estiver pendente.
            </p>
            <p>
              Depois do aceite, a conta é classificada sob um apelido. Não há vídeo público nem perfil público. Essas
              páginas não estão no mapa do site. Pede-se aos mecanismos de busca que não indexem o cartão, o arquivo e
              as páginas do responsável. Cidade, clube, uma nota e hashtags não são guardados para um menor, e o nome
              público é um apelido, não um nome civil completo. Contas são para pessoas a partir de 13 anos. Maior Onda Remada é aberta a partir dos 18 anos. No 18º aniversário o
              perfil e os vídeos permanecem privados até o surfista optar. Toda onda que o menor inscreve passa pela
              mesma validação técnica automática que qualquer outro atleta.
            </p>
            <p>
              O menor reconhece o cadastro. O responsável aceita os Termos de uso. Esse aceite é separado do
              reconhecimento do menor. Ele diz que os juízes veem o vídeo, que o perfil público permanece fechado, e
              que o registro de consentimento é guardado por cinco anos e depois apagado. O registro contém a hora, o
              endereço de rede, o navegador, o e-mail do responsável, o nome do responsável, o vínculo, a versão dos
              termos, o texto da licença do vídeo, a versão {GUARDIAN_VIDEO_LICENSE_VERSION} dessa licença e um hash com chave do e-mail do
              surfista. Quando um juiz abre o vídeo de um menor, o registro guarda a conta do juiz, o envio e a hora.
              A finalidade é auditar o acesso à imagem do menor e proteger o menor, com base no art. 7º, VI e IX, e no
              art. 14 da LGPD. Se a conta do menor ou o envio for apagado primeiro, o vínculo com o menor é removido. O que resta é um identificador pseudônimo do envio, o juiz e a hora. Se a conta do juiz for apagada, o juiz permanece só como um identificador pseudônimo. Nos dois casos o registro é apagado depois de 5 anos. O responsável pode revogar esse aceite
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
