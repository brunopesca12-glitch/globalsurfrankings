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
          Uma pessoa, uma conta. Você entra só com Google, Apple ou Passkey. Não há senha da plataforma. No primeiro acesso, a pessoa informa a data de nascimento e o pico numa segunda etapa. O apelido é o nome nos
          rankings. Um pseudônimo é permitido para todos. Não pedimos nome civil. Não pedimos documento de identidade
          para criar a conta ou para inscrever uma onda. Você também pode guardar país, cidade, clube, uma nota curta e hashtags.
        </p>
        <p>
          {adultsOnly ? null : "Um menor, inclusive abaixo de 13, cria conta como um adulto. "}
          Guardamos a data de nascimento, criptografada, para definir a divisão (Open, Masters 40+, Grandmasters 50+, Kahuna 60+, sub-18 ou sub-15, masculina e feminina, pela sua idade na data da onda). Você não pode alterar essa data. Um erro pode ser
          corrigido. Não publicamos a data.
        </p>
        <p>
          Maior Onda Remada é só por remada, sem reboque, e é julgada pela maior onda remada. É aberta a partir
          dos 18 anos. Uma conta mais nova não pode escolhê-la nem inscrever uma onda nela.
        </p>
        {adultsOnly ? null : (
          <>
            <p>
              Se você tem de 13 a 17, o e-mail do responsável pode ser guardado. A conta funciona na hora, como a de um adulto.
            </p>
            <p>
              O perfil e o vídeo do menor são públicos como os do adulto, e o menor segue e é seguido como o adulto.
              Na publicação do julgamento, o juiz menor de 18 aparece só pelo código, nunca pelo nome.
            </p>
            <p>
              Julgar faz parte de participar. Uma conta que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os
              julgamentos usam ondas de outros surfistas, sem filtro por idade.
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
          envio, na sua conta e no envio. O menor aceita estes termos e concede a mesma licença do adulto.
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
          <li>O identificador do Google, da Apple ou da Passkey; o e-mail, aceitando o e-mail oculto da Apple; o apelido; o país; o gênero da divisão; a data de nascimento criptografada e nunca exibida (em público só a divisão); o e-mail do responsável dos 13 aos 17; e, se a pessoa quiser, nome real, foto e Instagram. Não guardamos senha, telefone, endereço, documento de identidade nem dado de pagamento.</li>
          <li>Data de nascimento, informada na segunda etapa do primeiro acesso, guardada criptografada e nunca exibida; serve para a divisão. Você não pode alterá-la. Um erro pode ser corrigido.</li>
          {adultsOnly ? null : (
            <li>
              Dos 13 aos 17, guardamos o e-mail do responsável. Guardar esse e-mail não segura a conta.
            </li>
          )}
          <li>
            Divisão de gênero e país, quando um registro de atleta é aberto. Esse registro abre na hora, em qualquer idade. Cidade, clube, uma nota curta e hashtags seguem a mesma regra do adulto, em qualquer idade.
          </li>
          <li>Arquivos de vídeo ou links que você envia, um hash criptográfico do arquivo e hashes perceptuais de rankings amostrados.</li>
          <li>
            A declaração de envio que você marca: que você é o surfista, que tem os direitos sobre as imagens e que a onda foi surfada na temporada corrente. O menor aceita os termos e concede a mesma licença do adulto.
          </li>
          <li>Cédulas de julgamento: quais ondas você colocou na lista e a ordem que guardou. {ART16_PT}</li>
          <li>Denúncias de que uma onda não é da temporada corrente, e notas dessa análise.</li>
          <li>Quando um juiz abre o vídeo de um menor, a conta do juiz, o envio e a hora.</li>
        </ul>
        <p>
          O servidor também recebe dados técnicos usuais: endereço IP, tipo de navegador e a hora do pedido, nos
          registros do hospedeiro. Os registros de IP são apagados depois de 30 dias. O acesso usa um cookie de sessão.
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
            : "A partir dos 18 anos o perfil público mostra a divisão, o apelido e os campos que você escolhe exibir. O perfil público mostra a divisão, o apelido e os campos que a pessoa escolhe exibir, em qualquer idade."}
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
            O serviço que envia e-mail da conta a partir de no-reply@gsr.surf. Se não for enviado,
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
          publicados. Os registros de IP são apagados depois de 30 dias. Os registros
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
              Um menor, inclusive abaixo de 13, tem a mesma experiência do adulto. Nenhuma conta espera o responsável. Dos 13 aos 17, o e-mail do responsável pode ser guardado.
            </p>
            <p>
              O perfil e o vídeo do menor são públicos como os do adulto. Maior Onda Remada é aberta a partir dos 18 anos.
            </p>
            <p>
              Quando um juiz abre o vídeo de um menor, o registro guarda a conta do juiz, o envio e a hora.
              A finalidade é registrar o acesso à imagem do menor e proteger o menor, com base no art. 7º, VI e IX, e no
              art. 14 da LGPD. Se a conta do menor ou o envio for apagado primeiro, o vínculo com o menor é removido. O que resta é um identificador pseudônimo do envio, o juiz e a hora. Se a conta do juiz for apagada, o juiz permanece só como um identificador pseudônimo. Nos dois casos o registro é apagado depois de 5 anos.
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
            : "Coordenadas desenhadas na imagem não são removidas, e uma sobreposição visível é enviada para análise."}{" "}
          Se o remux não puder ser feito, o original permanece em armazenamento privado, sem URL pública.{" "}
          {adultsOnly
            ? "O original fica privado até fechar a auditoria da temporada e depois é apagado."
            : "O original fica privado até fechar a auditoria da temporada e depois é apagado."}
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
