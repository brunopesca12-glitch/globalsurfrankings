import type { ReactNode } from "react";
import Link from "next/link";
import { THEMES } from "@/lib/catalogue";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;
const week = "segunda a domingo, UTC (domingo 21:00 a domingo 20:59, horário de São Paulo)";
const draft = "Rascunho — em revisão jurídica; versão final antes do lançamento.";
const clock = "12:00, horário de São Paulo";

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
        A idade da divisão é a idade em {longDate(SEASON_ONE.ageAsOf)}. Abaixo de 40 é Open. 40 ou mais é Masters 40+.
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
        One vai de {seasonRange}. Biggest Paddle-In Wave é só para 18 anos ou mais.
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
        A Season One vai de {longDate(SEASON_ONE.startsOn)} a {longDate(SEASON_ONE.endsOn)}. Pontos de antes da Season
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
  return (
    <Shell title="Termos de uso">
      <p>{draft}</p>
      <p className="mt-4">Versão 2026-11-29.</p>
      <p className="mt-4">
        Envie sua melhor onda a cada semana, uma por modalidade. Juízes comparam as ondas. Como um resultado se
        confirma será publicado nas <Link href="/pt/rules">Regras</Link> antes da abertura.
      </p>
    </Shell>
  );
}

export function PtPrivacy() {
  return (
    <Shell title="Privacidade">
      <p>{draft}</p>
      <p className="mt-4">Versão 2026-11-29.</p>
      <p className="mt-4">
        A GSR é operada em nome próprio pela pessoa {"{{CONTROLADOR_NOME}}"}. Ainda não há empresa. Ele é o controlador
        dos dados descritos aqui.
      </p>
      <p className="mt-4">
        O próprio operador, {"{{CONTROLADOR_NOME}}"}, atua como encarregado. Canal: privacy@gsr.surf.
      </p>
      <p className="mt-4">
        Os processadores tratam dados nos Estados Unidos. A transferência segue o art. 33 da LGPD. A base legal e as
        salvaguardas serão nomeadas antes do lançamento.
      </p>
      <p className="mt-4">
        Cidade, clube, uma nota e hashtags são guardados só para quem tem 18 anos ou mais e o perfil público aberto. O
        cadastro de 13 a 17 não guarda cidade, clube, nota nem hashtags.
      </p>
    </Shell>
  );
}
