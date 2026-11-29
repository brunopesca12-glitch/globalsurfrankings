# Copy da página de juiz — gsr.surf (PT-BR)

**Uso:** texto para o GSR Dev implementar. Sem deploy a partir deste arquivo. [INTERNO] Em texto público, não falar de prêmio, purse ou pagamento (nem “não há pagamento”, nem “to be announced”).
**Rota sugerida:** `/judges` ou `/juiz` (slug PT vs EN ainda pendente do Bruno).
**Voz:** direta, sem hype. Esta página é a porta pública para quem quer ser juiz da GSR (achado J-01 da auditoria: hoje a rota dá 404).

<!--
DEV — CONSTANTE ÚNICA (troque só aqui)

    PAINEL_JUIZES = 7

O número 7 é RECOMENDADO — produto e recomendação do Compliance
(emendar a Constituição da Season One para um painel calibrado com
quórum 7; Q-02 no QUADRO). A decisão ainda está com o Bruno.

Não trate 7 como regra já publicada até ele confirmar. A constante
fica SÓ neste comentário, enquanto a Q-02 estiver aberta — não vai
ao HTML público. Não espalhe o algarismo 7 em outros arquivos de
copy (a home, de propósito, não cita o número).

Se o Bruno decidir outro modelo (por exemplo, os cinco colégios e
15 comparações da Constituição atual), esta página é reescrita a
partir dessa constante — não publique um terceiro sistema no meio.
-->

## Título da página

Ser juiz na GSR

## O que um juiz da GSR faz

Na GSR, uma onda não recebe nota: recebe um lugar. O juiz compara ondas da mesma modalidade e da mesma divisão e as coloca em ordem, da melhor para as demais.

O julgamento é cego: a tela não mostra o nome do surfista. O juiz nunca julga a própria onda, nem a de alguém com quem tenha vínculo. Só o resultado agregado é publicado; o voto individual não é atribuído em público.

A semana de competição corre em UTC: no Brasil, de domingo às 21h até o domingo seguinte às 20h59. Os quadros saem toda segunda-feira ao meio-dia, horário de Brasília, a partir dessas comparações.

## O painel

<!--
DEV: constante de rascunho, NÃO publicar enquanto a Q-02 estiver aberta:
PAINEL_JUIZES = 7 (ver comentário no topo). O parágrafo público abaixo
é neutro de propósito e não cita tamanho nem quórum.
-->

As ondas são comparadas por um painel, à cega. O tamanho do painel e a regra de fechamento do resultado serão publicados nas Regras antes da abertura.

Surfistas que competem também ajudam a julgar outras ondas — é parte de entrar no circuito. Esta página é para quem quer se candidatar ao painel da GSR, competindo ou não.

## O que se espera

- Comparar, não dar nota. Coloque a onda na sua ordem; não atribua um número.
- Julgar à cega e com independência. O lugar da onda vem do que está no filme, não de quem surfa.
- Cumprir a fila da semana, para o painel fechar no prazo do veredito de segunda.
- Aceitar o Termo do Juiz, quando ele for apresentado no fluxo de candidatura.
- Declarar vínculos que você conheça e recusar uma comparação se reconhecer um conflito. A recusa não é punida.

## Independência e conflito de interesse

O juiz é independente. A reputação nasce do volume de julgamentos e da concordância com o resultado — nunca da direção de um voto.

Há conflito, e a comparação deve ser recusada, quando a onda for:

- sua, ou de uma bateria em que você compete na mesma semana;
- filmada por você, ou com crédito seu;
- de alguém de quem você é responsável, cônjuge, companheiro ou parente próximo;
- de alguém com quem você tem relação de patrocínio, emprego ou representação comercial.

Julgar sabendo do conflito é irregular. Se a tela não mostrar o vínculo e você o reconhecer, recuse.

## Como se candidatar

A candidatura a juiz será anunciada nesta página.

<!--
DEV — FORMULÁRIO DE CANDIDATURA (P0-3 / parecer, regra do formulário):
O fluxo (nome, e-mail, uma linha de experiência) NÃO vai ao ar sem:
(i) caixa de destino confirmada (alinhar a parcerias@ / partners@
    como alias do mesmo destino, quando forem criadas na Porkbun;
    não usar privacy@ para isso; não usar privacidade@);
(ii) aviso visível no formulário, com a finalidade («avaliar a
    candidatura a juiz e responder») e o link da
    [Política de Privacidade](/privacy);
(iii) o Termo do Juiz, ou a frase de que o termo será apresentado
    e aceito antes da ativação.
Não pedir documento nem carteira. O CTA não leva a 404 nem ativa
juiz sem o termo. Até (i)–(iii), não publique formulário, mailto
nem botão que colete dado pessoal. A página pública só anuncia
que a candidatura será aberta aqui.
-->

<!--
Fluxo previsto, só depois de (i)–(iii) acima:
1. Crie um perfil na GSR, se ainda não tiver.
2. Candidate-se pelo fluxo desta página.
3. A mesa avalia a candidatura e responde por e-mail.
CTA previsto: Candidatar-se. Não reutilizar `/judge` (hoje exige
conta de atleta e cai no duelo).
-->

## Quem pode se candidatar

A porta não é só para quem compete. A idade mínima é 13 anos. Menores de 13 anos não abrem conta na Season One. Se você julga surfe com independência e pode cumprir a fila da semana, pode se candidatar.

De 13 a 17, só se julga com o aceite do responsável para essa finalidade, e com perfil protegido e privado por padrão. A regra de quem julga onda de menor ainda pode ser afinada antes da abertura; o fluxo deve seguir o que o Compliance publicar nos Termos.

## Rodapé desta página

GSR · Global Surf Rankings · Season One · gsr.surf
Os quadros saem toda segunda-feira ao meio-dia, horário de Brasília.
A GSR não é afiliada, endossada nem patrocinada por nenhum outro circuito, liga ou marca de surfe.

**Operador (placeholder):** {{OPERADOR}}

<!--
DEV: não substitua {{OPERADOR}} por um nome de pessoa nesta página.
A linha pública do operador está pendente (nome público ainda não
aprovado; linha final do Compliance até 18:45 de 29/11). A redação
provisória vive só no README.md. Sem identificador fiscal e sem
endereço na copy pública.
-->
