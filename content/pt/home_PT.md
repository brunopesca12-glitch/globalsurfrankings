# Copy da home — gsr.surf (PT-BR)

**Uso:** texto para o GSR Dev implementar. Não é deploy. Não alterar o repositório a partir deste arquivo.
**Idioma:** português do Brasil.
**Fonte:** Season One, 1º de janeiro a 31 de outubro de 2027. Voz direta, sem hype.

<!--
DEV — NOTAS DE IMPLEMENTAÇÃO

1. Ordem da página (obrigatória):
   a) hero (frase do que é a GSR)
   b) sublinha (para quem é)
   c) três caminhos de entrada com CTA
   d) como funciona (passos)
   e) linha da segunda ao meio-dia
   f) modalidades e categorias (bloco curto)
   g) selo Founding Season e linha de menores
   h) SÓ ENTÃO o duelo de ondas (A/B)
   i) rodapé

   O duelo NÃO pode ser o primeiro viewport. A auditoria de 29/11/2026
   (S-01) mostrou que o visitante não entende o que é a GSR quando a
   home abre direto no duelo.

2. Marcador do duelo: procure a âncora [POSICAO_DO_DUELO] abaixo.

3. Rotas sugeridas dos CTA (slugs PT vs EN ainda pendentes do Bruno):
   - Surfista → cadastro / envio de onda (hoje /sign-up e /enter)
   - Juiz → página de juiz (hoje /judges; copy em juiz_PT.md)
   - Patrocinador → página de patrocinador (hoje /sponsors; copy em patrocinador_PT.md)

4. [INTERNO] Não usar: o sinônimo banido de modalidade; nomes comerciais de terceiros; preços;
   qualquer menção a prêmio, purse ou pagamento (nem “não há prêmio”, nem “to be announced”);
   esquerda/direita; estatística sem fonte; "Best Big-Wave
   Surfer" (o nome público é Biggest Paddle-In Wave); "juízes podem
   reclassificar uma onda"; GlobalSurfRankings.com como domínio
   principal do rodapé (o endereço é gsr.surf).

5. Não fixar no texto o número de semanas da temporada (43 vs. 43 +
   semana parcial de 1 a 3/01 está pendente). Não fixar o painel de
   7 juízes nesta página; isso está só em juiz_PT.md, ainda pendente.
-->

## Título da página

Global Surf Rankings — o ranking mundial semanal do surfe

## Hero

**H1 / frase única (o que é a GSR):**

A GSR é o ranking mundial semanal do surfe por envio de vídeo.

**Sublinha (para quem é):**

Para surfistas a partir de 13 anos, em qualquer praia ou piscina. A Season One vai de 1º de janeiro a 31 de outubro de 2027: entrar e enviar sua onda é grátis.

## Três caminhos de entrada

Três portas, no mesmo bloco, com o mesmo peso visual. Cada uma leva à página ou ao fluxo correspondente.

### Surfista

**Título:** Surfista
**Texto:** Filme a onda da sua semana e entre no ranking mundial. Uma onda por semana, em cada modalidade.
**CTA:** Enviar sua onda
**Destino sugerido:** cadastro / envio (`/sign-up` ou `/enter`, conforme o visitante já tiver conta)

### Juiz

**Título:** Juiz
**Texto:** As ondas são comparadas à cega, por um painel. Se você quer julgar, candidate-se.
**CTA:** Candidatar-se
**Destino sugerido:** `/judges` (copy em `juiz_PT.md`)

### Patrocinador

**Título:** Patrocinador
**Texto:** A Season One abre sem patrocinador. O assento de apresentação da liga se chama Founding Presenter.
**CTA:** Conhecer o Founding Presenter
**Destino sugerido:** `/sponsors` (copy em `patrocinador_PT.md`)

## Como funciona

Bloco curto, em quatro passos. Sem fórmula de pontos e sem jargão interno (ballot, desk, college, hashboard).

1. **Você envia uma onda.** Uma por semana, em cada modalidade. O filme é o que a câmera viu — sem corte, sem trilha, sem letreiro. A mesma onda não entra em duas modalidades, e a onda precisa ter sido surfada naquela semana. A semana de competição corre em UTC: no Brasil, de domingo às 21h até o domingo seguinte às 20h59.
2. **Juízes comparam as ondas, à cega.** A onda não recebe nota: recebe um lugar. Quem julga não vê o nome do surfista e não julga a própria onda. Quem envia uma onda na semana também compara outras ondas daquela semana. A inscrição entra no quadro quando essa fila da semana está completa.
3. **Toda segunda, ao meio-dia de Brasília, sai o quadro.** É o veredito da semana, em cada modalidade e em cada divisão.
4. **Os seus dez melhores resultados da temporada montam o ranking.** Ninguém é punido por uma semana ruim. No fechamento, em 31 de outubro de 2027, saem os títulos da Season One.

## Linha da segunda ao meio-dia

Destaque, visível também fora do passo 3 — no hero menor, num selo ou numa faixa, à escolha do layout. O texto é este:

A semana de competição corre em UTC: no Brasil, de domingo às 21h até o domingo seguinte às 20h59. Os quadros saem toda segunda-feira ao meio-dia, horário de Brasília.

## Modalidades e divisões

**Título do bloco:** Sete modalidades, quatro divisões

A Season One tem sete modalidades. Cada uma é um campeonato próprio, toda semana:

- Tubo
- Aéreo
- Onda grande — *Biggest Paddle-In Wave*: uma só categoria (a maior onda remada), apenas por remada, sem reboque; disputada nas quatro divisões, só para maiores de 18 anos.
- Onda pequena
- Frontside
- Backside
- Piscina

Há quatro divisões em cada modalidade, inclusive na Onda Grande: Open masculino, Open feminino, Masters 40+ masculino e Masters 40+ feminino. Open é aberto a partir de 13 anos — a idade mínima é de acesso, não uma divisão — salvo a Onda Grande, só 18+. Masters 40+ é a única divisão por idade.

**Nota ao Dev:** use exatamente *Biggest Paddle-In Wave* como nome público da modalidade de onda grande (não “Best Big-Wave Surfer”). Não explique a regra por oposição a outro circuito ou marca.

## Founding Season e menores

**Founding Season:** Quem cria perfil na Season One recebe o selo Founding Season. O selo é da temporada de fundação: não se transfere e não se emite depois que a temporada fecha.

**Idade:** A idade mínima na plataforma é 13 anos. De 13 a 17, a entrada é só com o aceite do responsável, e o perfil fica protegido e privado por padrão. Menores de 13 anos não abrem conta na Season One. A Onda Grande (*Biggest Paddle-In Wave*) é só para maiores de 18: quem tem de 13 a 17 entra em até seis modalidades, não sete.

## [POSICAO_DO_DUELO]

<!--
DEV: o duelo de ondas (comparação A/B, "qual onda vai mais longe / fica acima")
entra AQUI, abaixo de todo o bloco explicativo (hero, para quem é, caminhos,
como funciona, linha da segunda, modalidades, selo e menores).

Sugestão de título acima do duelo, se o layout pedir um:
"Enquanto isso, compare duas ondas."
Não use o duelo como abertura da página.
O critério do duelo deve ser o da modalidade em tela, em linguagem
simples — não "goes higher" genérico, que a auditoria apontou como
ambíguo (melhor onda ou maior onda?).
-->

**Título opcional acima do duelo:** Enquanto isso, compare duas ondas.

**Microcopy opcional, se o duelo estiver visível para visitante deslogado:**

Duas ondas da mesma modalidade. Qual fica acima? Você pode comparar mesmo antes de criar o perfil.

## Rodapé — microcopy

**Linha de marca:** GSR · Global Surf Rankings · Season One · 1º de janeiro a 31 de outubro de 2027

**Linha de rito:** Os quadros saem toda segunda-feira ao meio-dia, horário de Brasília.

**Não afiliação:** A GSR não é afiliada, endossada nem patrocinada por nenhum outro circuito, liga ou marca de surfe.

**Endereço:** gsr.surf

**Links:** Sobre · Regras · Termos · Privacidade · Juízes · Patrocinador

**Nota ao Dev:** o domínio no rodapé é **gsr.surf**. Não use GlobalSurfRankings.com como assinatura principal (achado G-02 da auditoria). Privacidade continua em privacy@gsr.surf; o contato comercial está na página de patrocinador, não neste rodapé, até o Dev confirmar a caixa.

**Operador (placeholder):** {{OPERADOR}}

<!--
DEV: não substitua {{OPERADOR}} por um nome de pessoa nesta página.
A linha pública do operador está pendente (nome público ainda não
aprovado; linha final do Compliance até 18:45 de 29/11). A redação
provisória vive só no README.md. Sem identificador fiscal e sem
endereço na copy pública.
-->
