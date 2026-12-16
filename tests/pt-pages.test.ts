import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AboutPage from "@/app/about/page";
import FaqPage from "@/app/faq/page";
import { HomeExplainer } from "@/components/HomeExplainer";
import { JudgesGuide as JudgesPage } from "@/components/JudgesGuide";
import PrivacyPage from "@/app/privacy/page";
import RulesPage from "@/app/rules/page";
import { SponsorsView as SponsorsPage } from "@/components/SponsorsView";
import { SurfersGuide as SurfersPage } from "@/components/SurfersGuide";
import TermsPage from "@/app/terms/page";
import { PtAbout, PtFaq, PtHome, PtJudges, PtPrivacy, PtRules, PtSponsors, PtSurfers, PtTerms } from "@/components/pt/Pages";
import { GuestEye } from "@/components/DuelStage";
import { copy, portugueseStrings } from "@/lib/i18n";
import { weekCloseSentence } from "@/lib/week-close-copy";
import { controllerLabel } from "@/lib/public-site";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

vi.mock("@/app/actions/feed", () => ({
  answerGuestDuel: async () => null,
  setVoteConfidence: async () => false,
  voteCalibration: async () => ({ ok: false }),
  voteLive: async () => ({ ok: false }),
  voteSeat: async () => ({ ok: false }),
}));

vi.mock("@/app/actions/review", () => ({
  flagPublished: async () => ({ error: null, sent: false }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const BANNED = /quórum|câmara|painel|mediana|prêmio|premiação|seis modalidades|\b7[\s-]*juízes?\b|partners@|sponsors@|parcerias@/i;
const IDENTITY_WHEN_PAID_PT =
  "Não há checagem de identidade para entrar. Se houver prêmio, a identidade é verificada só então, nos termos do Art. 31.";
const CLEARING_HOUSE_PT =
  "O GSR.surf é a câmara de compensação e de custódia da liga, o registro que valida cada onda, cada julgamento e cada ranking.";

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

describe("Portuguese public pages", () => {
  const pages = [
    html(createElement(PtHome)),
    html(createElement(PtSponsors)),
    html(createElement(PtJudges)),
    html(createElement(PtSurfers)),
    html(createElement(PtRules)),
    html(createElement(PtFaq)),
    html(createElement(PtAbout)),
    html(createElement(PtTerms)),
    html(createElement(PtPrivacy)),
  ];

  it("keeps the banned judging and prize words off every Portuguese page", () => {
    for (const page of pages) {
      expect(page.replaceAll(IDENTITY_WHEN_PAID_PT, "").replaceAll(CLEARING_HOUSE_PT, "")).not.toMatch(BANNED);
      expect(page).not.toContain("<div hidden");
    }
  });

  it("opens with the definition, the language stays switchable, and the legal pages show the draft notice", () => {
    expect(pages[0]).toContain("A GSR é o ranking mundial semanal do surfe por envio de vídeo.");
    expect(pages[0]).toContain("Melhor Tubo");
    expect(pages[0]).toContain("entrar e enviar a onda é gratuito.");
    expect(pages[0]).not.toContain("A inscrição é gratuita.");
    expect(pages[0]).toContain("Uma modalidade é");
    expect(pages[0]).not.toMatch(/seis modalidades/);
    expect(pages[2]).not.toContain("As candidaturas de juiz serão anunciadas nesta página.");
    expect(pages[2]).not.toContain("Como se candidatar");
    expect(pages[2]).not.toContain("se candidatar a julgar");
    expect(pages[1]).toContain("A Season One não tem patrocinador.");
    expect(pages[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ")).toContain(
      "Para manifestar interesse, escreva para partnerships@gsr.surf. Isso não é uma oferta nem cria compromisso de nenhuma das partes.",
    );
    expect(pages[1]).not.toContain("sem patrocinador no lançamento");
    expect(pages[1]).toContain("Global Surf Rankings apresentado por Founding Presenter");
    expect(pages[1]).not.toContain("o nome do Founding Presenter");
    expect(pages[4].replace(/\s+/g, " ")).toContain("Os campeões são coroados depois de 31 de outubro de 2027.");
    expect(pages[1]).not.toContain("[Founding Presenter]");
    expect(pages[5]).toContain("A Season One começa sem patrocinador.");
    expect(pages[5]).toContain("três cadeiras");
    expect(readFileSync("app/pt/sponsors/page.tsx", "utf8")).toContain(
      'description: "O que é o Founding Presenter e como falar com a GSR. A Season One não tem patrocinador."',
    );
    expect(pages[2]).toContain("Julgar faz parte de participar.");
    const sealedHold = "Cada 3 julgamentos valem 1 envio, acumulados ao longo da temporada: cada onda enviada usa 1 crédito e fica retida, fora do veredito semanal, enquanto você não tiver nenhum.";
    expect(pages[2]).toContain(
      `${sealedHold} Se ainda não houver outras ondas que você possa julgar, sua onda é liberada sem esperar.`,
    );
    const releasedNow = `${sealedHold} Se não houver outras ondas para julgar agora, sua onda é liberada.`;
    expect(pages[3]).toContain(releasedNow);
    expect(pages[5]).toContain(releasedNow);
    expect(pages[7]).toContain(releasedNow);
    expect(pages[2]).toContain("Cada juiz coloca uma onda nova na própria lista, sem ver o nome.");
    expect(pages[2]).not.toContain("O julgamento é cego");
    const undo = "Uma colocação pode ser alterada até domingo às 23:59 (UTC−03). Depois disso, ela fica definitiva.";
    expect(pages[2]).toContain(undo);
    expect(pages[4]).toContain(undo);
    expect(pages[7]).toContain(undo);
    expect(pages[7]).not.toContain("A nota do juiz (eye score) é a pontuação do juiz, não da onda.");
    expect(pages[2].replace(/&#x27;/g, "'")).toContain("Declare os vínculos que você conhece. Escreva para privacy@gsr.surf com o assunto 'Ties'. O sistema não confere vínculos de família ou de patrocínio por você, então declare-os antes de julgar. Você julga o que lhe é apresentado e não se recusa.");
    expect(pages[2].replace(/&#x27;/g, "'")).toContain("O sistema nunca mostra a você uma onda sua, nem uma onda da combinação exata de modalidade e divisão em que você se inscreveu nesta temporada — você pode julgar todas as outras combinações. Ele não confere vínculos de família ou de patrocínio. Declare a privacy@gsr.surf, com o assunto 'Ties', o vínculo com filho ou tutelado, cônjuge ou parente próximo, ou com quem tem com você patrocínio, emprego ou representação. Julgar a onda de alguém com quem você tem esse vínculo, sem declarar, significa banimento. Você julga o que lhe é apresentado e não se recusa.");
    expect(pages[2]).toContain("Você coloca cada onda nova na sua lista, sem ver o nome, e cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada. O julgamento fecha no domingo às 23:59 (UTC−03).");
    expect(pages[2]).toContain("O ranking sai toda segunda às 12:00 (UTC−03).");
    expect(pages[2]).not.toContain("de segunda 00:00 UTC");
    expect(pages[2]).toContain("Um juiz é independente. A nota do juiz vem de quão perto a lista dele fica do resultado de segunda e das ondas de resposta conhecida que ele coloca na lista — nunca do sentido de uma só colocação.");
    expect(pages[2]).not.toContain("A reputação vem do volume de julgamentos");
    expect(pages[2]).not.toContain("O operador filtra");
    const ties =
      "O sistema nunca mostra a você uma onda sua, nem uma onda da combinação exata de modalidade e divisão em que você se inscreveu nesta temporada — você pode julgar todas as outras combinações. Ele não confere vínculos de família ou de patrocínio. Declare a privacy@gsr.surf, com o assunto 'Ties', o vínculo com filho ou tutelado, cônjuge ou parente próximo, ou com quem tem com você patrocínio, emprego ou representação. Você julga o que lhe é apresentado e não se recusa.";
    expect(pages[4].replace(/&#x27;/g, "'").replace(/\s+/g, " ")).toContain(`${ties} A tela não mostra o surfista.`);
    expect(pages[7].replace(/&#x27;/g, "'").replace(/\s+/g, " ")).toContain(`Você coloca cada onda nova na sua lista. ${ties} A tela não mostra o surfista.`);
    expect(pages[4].replace(/\s+/g, " ")).toContain("inclusive Pool Ride");
    expect(pages[4].replace(/\s+/g, " ")).toContain("filmagem original e da temporada corrente");
    expect(pages[4]).not.toContain("não publicada");
    expect(pages[4]).toContain("banimento de um ano");
    // The official English Constitution is appended below the summary and names Wave Pool Ride.
    const rulesSummary = pages[4].replace(/<section\b[^>]*data-testid="official-constitution"[^>]*>[\s\S]*?<\/section>/, "");
    expect(rulesSummary).not.toMatch(/Wave Pool|banimento permanente|pré-temporada|preseason|pre-season/i);
    expect(pages[7]).toContain("Pool Ride é uma modalidade");
    expect(pages[7]).toContain("banimento de um ano");
    expect(pages[7]).not.toContain("banimento permanente");
    expect(pages[4]).not.toContain("O operador filtra");
    expect(pages[7]).not.toContain("O operador filtra");
    expect(pages[5]).toContain("O responsável pode revogar o aceite ou apagar a conta pelo link no e-mail.");
    expect(pages[2]).toContain("Como funciona o julgamento");
    expect(pages[2]).not.toMatch(/13 a 17/);
    const notice = "Minuta — em revisão jurídica; versão final antes do lançamento";
    const terms = pages[7];
    const privacy = pages[8];
    expect(terms.indexOf(notice)).toBeGreaterThanOrEqual(0);
    expect(terms.indexOf(notice)).toBeLessThan(terms.indexOf("<h1"));
    expect(privacy.indexOf(notice)).toBeLessThan(privacy.indexOf("<h1"));
    expect(privacy).toContain(controllerLabel("pt"));
    expect(privacy).not.toContain("{{CONTROLADOR_NOME}}");
    expect(privacy).toContain("art. 33");
    expect(privacy).toContain("nome do responsável");
    expect(privacy).toContain("vínculo");
    expect(privacy).toContain("Divisão de gênero e país");
    const week = "as inscrições fecham na sexta às 23:59 (UTC−03). Uma onda enviada depois disso entra na semana seguinte. O julgamento fecha no domingo às 23:59 (UTC−03)";
    expect(pages[0]).toContain(week);
    expect(pages[0]).not.toContain("domingo 21:00 a domingo 20:59");
    expect(pages[0]).not.toContain("20h59");
    expect(pages[2]).toContain("domingo às 23:59 (UTC−03)");
    expect(pages[2]).not.toContain("32 comparações");
    expect(pages[2]).not.toContain("44–49");
    expect(pages[5]).toContain("domingo às 23:59 (UTC−03). São 3 julgamentos para 1 envio, acumulados ao longo da temporada.");
    expect(pages[5]).not.toContain("32 comparações");
    expect(pages[5]).not.toContain("À parte");
    expect(pages[3]).toContain(IDENTITY_WHEN_PAID_PT);
    expect(pages[5]).toContain(IDENTITY_WHEN_PAID_PT);
    expect(pages[3]).toContain("arquivo original da câmera, cortado só no início e no fim da onda, sem nenhuma edição dentro da onda");
    const minorJulga =
      "Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos.";
    const flat = (markup: string) => markup.replace(/\s+/g, " ");
    expect(flat(pages[3])).toContain(minorJulga);
    expect(flat(pages[5])).toContain(minorJulga);
    expect(flat(pages[7])).toContain(minorJulga);
    expect(pages[3]).toContain("Só por remada. Sem reboque. Julgada pela maior onda remada. 18 anos ou mais.");
    expect(pages[3]).not.toContain("Paddle-in only");
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    const forms = readFileSync("components/Forms.tsx", "utf8");
    expect(enter).toContain("Semana atual: as inscrições fecham na sexta às 23:59 (UTC−03). Uma onda enviada depois disso entra na semana seguinte");
    expect(enter).toContain("Current week: submissions close on Friday at 23:59 UTC−03. A wave submitted after that enters the following week");
    expect(weekCloseSentence("pt")).toBe(
      "As inscrições fecham na sexta às 23:59 (UTC−03). Uma onda enviada depois disso entra na semana seguinte.",
    );
    expect(weekCloseSentence("en")).toContain("Friday at 23:59 UTC−03");
    expect(weekCloseSentence("pt")).not.toMatch(/\d{4}-W\d{2}/);
    const detailsAt = enter.indexOf("<details");
    expect(enter.indexOf("weekCloseSentence(locale)")).toBeLessThan(detailsAt);
    expect(enter.slice(detailsAt)).toContain("{weekCode}");
    expect(forms).toContain("Modalidade");
    expect(forms).toContain("Sua divisão é definida pela sua idade.");
    expect(forms).not.toContain("Título na sua divisão");
    expect(forms).not.toContain("Modalidade na sua divisão");
    expect(forms).toContain("Modality");
    expect(forms).toContain("Your division is set by your age.");
    expect(forms).not.toContain("Title in your division");
    expect(forms).toContain("MP4, WebM ou MOV.");
    expect(forms).toContain("MP4, WebM, or MOV.");
    expect(forms).toContain("{t.recordHint} {uploadLimitLabel(uploadLimit)}");
    const i18n = readFileSync("lib/i18n.ts", "utf8");
    expect(i18n).toContain('recordHint: "Film in 1080p, up to"');
    expect(i18n).toContain('recordHint: "Grave em 1080p, até"');
    expect(forms).toContain("Você precisa ter 13 anos ou mais para criar uma conta.");
    expect(readFileSync("lib/min-age.ts", "utf8")).toContain("You must be 13 or older to create an account.");
    expect(pages[3].replace(/\s+/g, " ").split("Toda onda é aceita e vai para revisão humana.").length - 1).toBe(1);
    expect(pages[5]).not.toContain("Onda grande");
    expect(copy("pt").keySet).toBe("O gabarito ainda está sendo definido.");
    expect(copy("pt").keySet).not.toContain("A chave ainda");
    expect(copy("en").keySet).toBe("The answer key is still being set.");
    expect(pages[3]).toContain(week);
    for (const page of pages) {
      expect(page).not.toContain("Onda Grande");
      expect(page).not.toContain("onda grande");
    }
    expect(pages[3]).toContain("Maior Onda Remada");
    expect(pages[4]).toContain("Maior Onda Remada");
    expect(pages[5]).toContain("Maior Onda Remada");
    const secondModality = "Não há uma segunda modalidade de Maior Onda Remada.";
    expect(pages[3].replace(/\s+/g, " ")).toContain(secondModality);
    expect(pages[5].replace(/\s+/g, " ")).toContain(secondModality);
    expect(pages[5]).toContain("Maior Onda Remada é aberta a partir dos 18 anos.");
    expect(pages[8]).toContain("Maior Onda Remada é aberta a partir dos 18 anos.");
    for (const page of pages) expect(page).not.toContain("A Maior Onda Remada");
    expect(pages[4]).toContain("arquivo original da câmera, cortado só no início e no fim da onda, sem nenhuma edição dentro da onda");
    const enTerms = html(createElement(TermsPage));
    const enPrivacy = html(createElement(PrivacyPage));
    const headings = (markup: string) => markup.match(/<h2\b/g)?.length ?? 0;
    expect(headings(terms)).toBe(headings(enTerms));
    expect(headings(privacy)).toBe(headings(enPrivacy));
    expect(enPrivacy.indexOf("Draft — under legal review; final version before launch")).toBeLessThan(enPrivacy.indexOf("<h1"));
    expect(enPrivacy).toContain("the relationship");
  });

  it("keeps each Portuguese page at least 70 percent as long as English", async () => {
    const words = (markup: string) =>
      markup
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z#0-9]+;/gi, " ")
        .split(/\s+/)
        .filter(Boolean).length;
    const pairs: [string, ReactNode, ReactNode][] = [
      ["home", createElement(PtHome), createElement(HomeExplainer, { signedIn: false })],
      ["sponsors", createElement(PtSponsors), createElement(SponsorsPage)],
      // GD-86 item 4: /surfers and /judges redirect to Rules; compare the moved texts themselves.
      ["judges", createElement(PtJudges), createElement(JudgesPage)],
      ["surfers", createElement(PtSurfers), createElement(SurfersPage)],
      ["rules", createElement(PtRules), createElement(RulesPage)],
      ["faq", createElement(PtFaq), createElement(FaqPage)],
      ["about", createElement(PtAbout), await AboutPage()],
      ["terms", createElement(PtTerms), createElement(TermsPage)],
      ["privacy", createElement(PtPrivacy), createElement(PrivacyPage)],
    ];
    for (const [name, pt, en] of pairs) {
      const ptWords = words(html(pt));
      const enWords = words(html(en));
      expect(ptWords, name).toBeGreaterThanOrEqual(Math.floor(enWords * 0.7));
    }
  });

  it("translates the guest eye card and keeps the English lines", () => {
    const quiet = "Three waves in a list, about twenty seconds. You can still create an account.";
    const en = copy("en");
    const pt = copy("pt");
    expect(en.guestQuiet).toBe(quiet);
    expect(en.yourEye).toBe("Your eye");
    expect(en.duelsCounted).toBe("{answered} waves placed in the list.");
    expect(en.higher).toBe("That's the higher wave.");
    expect(en.other).toBe("The key says the other one.");
    expect(en.rankings).toBe("Rankings");
    expect(en.waveA).toBe("New wave");
    expect(en.waveB).toBe("Wave already in your list");
    expect(pt.guestQuiet).toBe(
      "Três ondas numa lista, cerca de vinte segundos. Você ainda pode criar uma conta.",
    );
    expect(pt.yourEye).toBe("Seu olho");
    expect(pt.duelsCounted).toBe("{answered} ondas colocadas na lista.");
    expect(pt.higher).toBe("Essa é a onda mais alta.");
    expect(pt.other).toBe("O gabarito diz que é a outra.");
    expect(pt.rankings).toBe("Rankings");
    expect(pt.waveA).toBe("Onda nova");
    expect(pt.waveB).toBe("Onda que já está na sua lista");
    expect(pt.guestQuiet).not.toContain("Three duels");
    expect(pt.yourEye).not.toContain("Your eye");

    const enEmpty = html(createElement(GuestEye, { duels: [], locale: "en" }));
    const ptEmpty = html(createElement(GuestEye, { duels: [], locale: "pt" }));
    expect(enEmpty).toContain(quiet);
    expect(ptEmpty).toContain(pt.guestQuiet);
    expect(ptEmpty).not.toContain("Three duels");
    expect(ptEmpty).not.toContain("Your eye");

    const duel = { id: "duel-1", leftSrc: "/a.mp4", rightSrc: "/b.mp4" };
    const enDuel = html(createElement(GuestEye, { duels: [duel], locale: "en" }));
    const ptDuel = html(createElement(GuestEye, { duels: [duel], locale: "pt" }));
    expect(enDuel).toContain("Rankings");
    expect(enDuel).toContain("New wave");
    expect(enDuel).toContain("Wave already in your list");
    expect(ptDuel).toContain("Rankings");
    expect(ptDuel).toContain("Onda nova");
    expect(ptDuel).toContain("Onda que já está na sua lista");
    expect(ptDuel).not.toContain("Three duels");
    expect(ptDuel).not.toContain("Your eye");
    expect(ptDuel).not.toContain("New wave");

    const source = readFileSync("components/DuelStage.tsx", "utf8");
    const guest = source.slice(source.indexOf("export function GuestEye"));
    expect(guest).not.toContain("Three duels");
    expect(guest).not.toContain("Your eye");
    expect(guest).not.toContain("That's the higher wave.");
    expect(guest).not.toContain("The key says the other one.");
    expect(guest).toContain("t.yourEye");
    expect(guest).toContain("t.duelsCounted");
    expect(guest).toContain("t.higher");
    expect(guest).toContain("t.other");
    expect(guest).toContain("t.rankings");
  });

  it("keeps banned words out of the Portuguese interface strings", () => {
    for (const line of portugueseStrings()) expect(line).not.toMatch(BANNED);
  });

  it("stores the Portuguese source without DEV notes", () => {
    const dir = "content/pt";
    const files = readdirSync(dir).filter((name) => name.endsWith(".md"));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const name of files) {
      expect(readFileSync(join(dir, name), "utf8"), name).not.toMatch(/DEV/);
    }
  });
});
